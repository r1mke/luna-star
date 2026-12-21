/** Processing exchange/return requests against a real PostgreSQL. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { MS_PER_DAY } from "@/domain";
import type { ExchangeType } from "@/domain/types";

import { createOrder, createTwoSizes, createUser, stockOf } from "../orders/admin-test-fixtures";
import { isDatabaseReachable, truncateAll } from "../testing/db-helpers";

const onExchangeStatusChanged = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/server/notifications", async (original) => ({
  ...(await original<typeof import("@/server/notifications")>()),
  onExchangeStatusChanged,
}));

const reachable = await isDatabaseReachable();

describe.skipIf(!reachable)("admin exchanges", () => {
  let db: typeof import("../db").db;
  let admin: typeof import("./admin");
  let actor: { id: string };

  beforeAll(async () => {
    ({ db } = await import("../db"));
    admin = await import("./admin");
  });
  beforeEach(async () => {
    await truncateAll(db);
    onExchangeStatusChanged.mockClear();
    actor = await createUser(db, "STAFF");
  });
  afterAll(async () => {
    await truncateAll(db);
  });

  /** Delivered order of `quantity` × M and a pending request for all of it. */
  async function pending(type: ExchangeType, { stockL = 1, quantity = 1 } = {}) {
    const fixture = await createTwoSizes(db, 0, stockL);
    const order = await createOrder(db, {
      status: "DELIVERED",
      lines: [{ variantId: fixture.variantM.id, productId: fixture.product.id, quantity }],
    });
    const request = await db.exchangeRequest.create({
      data: {
        orderId: order.id,
        type,
        reason: "WRONG_SIZE",
        items: {
          create: [
            {
              orderItemId: order.items[0]!.id,
              quantity,
              newVariantId: type === "EXCHANGE" ? fixture.variantL.id : null,
            },
          ],
        },
      },
      include: { items: true },
    });
    return { ...fixture, order, request, itemId: request.items[0]!.id };
  }

  const approve = (requestId: string, newVariant?: { itemId: string; newVariantId: string }) =>
    admin.decideExchange(
      {
        requestId,
        decision: "APPROVE",
        message: null,
        replacements: newVariant ? [newVariant] : [],
      },
      actor,
    );
  const statusOf = async (id: string) =>
    (await db.exchangeRequest.findUniqueOrThrow({ where: { id } })).status;

  it("exchange: reserve → receive → ship → complete; order status stays DELIVERED", async () => {
    const f = await pending("EXCHANGE");
    const requestId = f.request.id;

    expect(await approve(requestId)).toMatchObject({ ok: true });
    expect(await stockOf(db, f.variantL.id)).toBe(0);
    expect(
      await admin.receiveExchangeItems(
        { requestId, items: [{ itemId: f.itemId, condition: "RESTOCK" }] },
        actor,
      ),
    ).toMatchObject({ ok: true });
    expect(await stockOf(db, f.variantM.id)).toBe(1);
    expect(
      await admin.refundReturn(
        { requestId, refundMethod: "CASH_IN_STORE", includeShipping: false },
        actor,
      ),
    ).toMatchObject({ code: "INVALID_TRANSITION" });
    expect(await admin.shipReplacement({ requestId, trackingNumber: "N1" }, actor)).toMatchObject({
      ok: true,
    });
    expect(await admin.completeExchange({ requestId }, actor)).toMatchObject({ ok: true });

    const request = await db.exchangeRequest.findUniqueOrThrow({
      where: { id: requestId },
      include: { events: { orderBy: { createdAt: "asc" } }, items: true, stockMovements: true },
    });
    expect(request).toMatchObject({
      status: "COMPLETED",
      newTrackingNumber: "N1",
      decidedByUserId: actor.id,
      refundAmount: null,
    });
    expect(request.items[0]!.condition).toBe("RESTOCK");
    expect(request.events.map((e) => e.toStatus)).toEqual([
      "APPROVED",
      "ITEM_RECEIVED",
      "NEW_SHIPMENT_SENT",
      "COMPLETED",
    ]);
    expect(request.stockMovements.map((m) => [m.reason, m.delta]).sort()).toEqual([
      ["EXCHANGE_RECEIVED", 1],
      ["EXCHANGE_RESERVED", -1],
    ]);
    const order = await db.order.findUniqueOrThrow({
      where: { id: f.order.id },
      include: { items: true },
    });
    expect(order.status).toBe("DELIVERED");
    expect(order.items[0]!.returnedQuantity).toBe(0);
    expect(onExchangeStatusChanged).toHaveBeenCalledTimes(4);
  });

  describe("automatic expiry of the reservation", () => {
    let expire: typeof import("./expire").expireReservations;
    beforeAll(async () => {
      ({ expireReservations: expire } = await import("./expire"));
    });
    const NOW = new Date("2026-12-21T03:00:00Z");
    const approvedDaysAgo = (id: string, days: number, ms = 0) =>
      db.exchangeRequest.update({
        where: { id },
        data: { decidedAt: new Date(NOW.getTime() - days * MS_PER_DAY + ms) },
      });

    it("after 14 days puts the piece back once and frees the units", async () => {
      const f = await pending("EXCHANGE");
      await approve(f.request.id);
      expect(await stockOf(db, f.variantL.id)).toBe(0);

      await approvedDaysAgo(f.request.id, 14, 1);
      expect(await expire(NOW)).toMatchObject({ expired: 0, failed: 0 });
      expect(await stockOf(db, f.variantL.id)).toBe(0);

      await approvedDaysAgo(f.request.id, 14);
      onExchangeStatusChanged.mockClear();
      expect(await expire(NOW)).toEqual({ expired: 1, failed: 0, productIds: [f.product.id] });
      expect(await expire(NOW)).toMatchObject({ expired: 0, failed: 0 });
      expect(await stockOf(db, f.variantL.id)).toBe(1);
      expect(await statusOf(f.request.id)).toBe("EXPIRED");
      expect(onExchangeStatusChanged).toHaveBeenCalledTimes(1);
      expect(
        await db.exchangeStatusEvent.findFirst({ where: { toStatus: "EXPIRED" } }),
      ).toMatchObject({ actorUserId: null, fromStatus: "APPROVED" });

      // A late parcel can still be recorded as a return on the order.
      const { recordReturn } = await import("../orders/admin-returns");
      expect(
        await recordReturn(
          {
            orderId: f.order.id,
            reason: "WRONG_SIZE",
            refundMethod: "CASH_IN_STORE",
            includeShipping: false,
            internalNote: null,
            items: [
              {
                orderItemId: f.order.items[0]!.id,
                quantity: 1,
                condition: "RESTOCK",
                seenReturnable: 1,
              },
            ],
          },
          actor,
        ),
      ).toMatchObject({ ok: true });
    });

    it("leaves returns and exchanges in other stages alone", async () => {
      const waiting = await pending("EXCHANGE");
      const aReturn = await pending("RETURN");
      await approve(aReturn.request.id);
      const received = await pending("EXCHANGE");
      await approve(received.request.id);
      await admin.receiveExchangeItems(
        {
          requestId: received.request.id,
          items: [{ itemId: received.itemId, condition: "RESTOCK" }],
        },
        actor,
      );
      for (const f of [waiting, aReturn, received]) await approvedDaysAgo(f.request.id, 30);
      expect(await expire(NOW)).toEqual({ expired: 0, failed: 0, productIds: [] });
      expect(await stockOf(db, received.variantL.id)).toBe(0);
    });

    it("item received at the same moment: exactly one of the two happens", async () => {
      for (let round = 0; round < 5; round++) {
        const f = await pending("EXCHANGE");
        await approve(f.request.id);
        await approvedDaysAgo(f.request.id, 15);
        const [run, receive] = await Promise.all([
          expire(NOW),
          admin.receiveExchangeItems(
            { requestId: f.request.id, items: [{ itemId: f.itemId, condition: "RESTOCK" }] },
            actor,
          ),
        ]);
        expect(run.failed).toBe(0);
        expect(run.expired + (receive.ok ? 1 : 0)).toBe(1);
        expect(await stockOf(db, f.variantL.id)).toBe(run.expired);
        expect(await stockOf(db, f.variantM.id)).toBe(receive.ok ? 1 : 0);
      }
    });
  });

  it("two requests for the last piece: exactly one is approved, the other stays pending", async () => {
    const a = await pending("EXCHANGE");
    const b = await db.exchangeRequest.create({
      data: {
        orderId: a.order.id,
        type: "EXCHANGE",
        reason: "OTHER",
        items: {
          create: [{ orderItemId: a.order.items[0]!.id, quantity: 1, newVariantId: a.variantL.id }],
        },
      },
    });
    const results = await Promise.all([approve(a.request.id), approve(b.id)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toMatchObject({ code: "OUT_OF_STOCK" });
    expect([await statusOf(a.request.id), await statusOf(b.id)].sort()).toEqual([
      "APPROVED",
      "PENDING",
    ]);
    expect(await stockOf(db, a.variantL.id)).toBe(0);
  });

  it("concurrent approve and reject of one request: one decision, stock moved at most once", async () => {
    const f = await pending("EXCHANGE", { stockL: 5 });
    const reject = () =>
      admin.decideExchange(
        { requestId: f.request.id, decision: "REJECT", message: "Rok", replacements: [] },
        actor,
      );
    const results = await Promise.all([
      approve(f.request.id),
      reject(),
      approve(f.request.id),
      reject(),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const approved = (await statusOf(f.request.id)) === "APPROVED";
    expect(await stockOf(db, f.variantL.id)).toBe(approved ? 4 : 5);
    expect(await db.exchangeStatusEvent.count()).toBe(1);
  });

  it("offers another variant of the same product only", async () => {
    const f = await pending("EXCHANGE", { stockL: 0 });
    const other = await createTwoSizes(db, 5, 5);
    expect(await approve(f.request.id)).toMatchObject({ code: "OUT_OF_STOCK" });
    expect(
      await approve(f.request.id, { itemId: f.itemId, newVariantId: other.variantM.id }),
    ).toMatchObject({ code: "WRONG_PRODUCT" });
    await db.variant.update({ where: { id: f.variantM.id }, data: { stock: 1 } });
    expect(
      await approve(f.request.id, { itemId: f.itemId, newVariantId: f.variantM.id }),
    ).toMatchObject({ ok: true });
    expect(await stockOf(db, f.variantM.id)).toBe(0);
    expect(
      (await db.exchangeRequestItem.findUniqueOrThrow({ where: { id: f.itemId } })).newVariantId,
    ).toBe(f.variantM.id);
  });

  it("rejection needs a message and moves no stock", async () => {
    const f = await pending("EXCHANGE");
    const decide = (message: string | null) =>
      admin.decideExchange(
        { requestId: f.request.id, decision: "REJECT", message, replacements: [] },
        actor,
      );
    expect(await decide(null)).toMatchObject({ code: "REJECTION_MESSAGE_REQUIRED" });
    expect(await statusOf(f.request.id)).toBe("PENDING");
    expect(await decide("Artikal je nošen.")).toMatchObject({ ok: true });
    expect(
      await db.exchangeRequest.findUniqueOrThrow({ where: { id: f.request.id } }),
    ).toMatchObject({ status: "REJECTED", decisionMessage: "Artikal je nošen." });
    expect(await stockOf(db, f.variantL.id)).toBe(1);
  });

  it("return: receiving updates the order once, the refund comes from the price snapshot", async () => {
    const f = await pending("RETURN", { quantity: 2 });
    const requestId = f.request.id;
    await approve(requestId);
    // Approval alone changes neither the order nor its returned units.
    expect(
      await db.order.findUniqueOrThrow({ where: { id: f.order.id }, include: { items: true } }),
    ).toMatchObject({ status: "DELIVERED", items: [{ returnedQuantity: 0 }] });
    const receive = () =>
      admin.receiveExchangeItems(
        { requestId, items: [{ itemId: f.itemId, condition: "RESTOCK" }] },
        actor,
      );
    const results = await Promise.all([receive(), receive()]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);

    expect(await stockOf(db, f.variantM.id)).toBe(2);
    const order = await db.order.findUniqueOrThrow({
      where: { id: f.order.id },
      include: { items: true, events: true },
    });
    expect(order.status).toBe("RETURNED");
    expect(order.items[0]!.returnedQuantity).toBe(2);
    expect(order.events).toHaveLength(1);

    expect(
      await admin.refundReturn(
        { requestId, refundMethod: "BANK_TRANSFER", includeShipping: true },
        actor,
      ),
    ).toEqual({ ok: true, value: { refundAmount: 2 * 2500 + 1000 } });
    expect(await admin.completeExchange({ requestId }, actor)).toMatchObject({ ok: true });
    expect(await db.exchangeRequest.findUniqueOrThrow({ where: { id: requestId } })).toMatchObject({
      status: "COMPLETED",
      refundAmount: 6000,
      refundMethod: "BANK_TRANSFER",
      refundedAt: expect.any(Date),
    });
  });

  it("a direct return cannot take a unit that was exchanged or is waiting for approval", async () => {
    const { recordReturn } = await import("../orders/admin-returns");
    const f = await pending("EXCHANGE", { stockL: 1 });
    const direct = () =>
      recordReturn(
        {
          orderId: f.order.id,
          items: [
            {
              orderItemId: f.order.items[0]!.id,
              quantity: 1,
              condition: "RESTOCK",
              seenReturnable: 0,
            },
          ],
          reason: "OTHER",
          refundMethod: "CASH_IN_STORE",
          includeShipping: false,
          internalNote: null,
        },
        actor,
      );
    expect(await direct()).toMatchObject({ code: "QUANTITY_EXCEEDED" });
    await approve(f.request.id);
    expect(await direct()).toMatchObject({ code: "QUANTITY_EXCEEDED" });
    await admin.receiveExchangeItems(
      { requestId: f.request.id, items: [{ itemId: f.itemId, condition: "RESTOCK" }] },
      actor,
    );
    expect(await direct()).toMatchObject({ code: "QUANTITY_EXCEEDED" });
  });

  it("concurrent steps on several requests of one order finish without deadlock", async () => {
    const f = await pending("EXCHANGE", { stockL: 20 });
    const ids = [f.request.id];
    for (let i = 0; i < 5; i++) {
      const more = await db.exchangeRequest.create({
        data: {
          orderId: f.order.id,
          type: "EXCHANGE",
          reason: "OTHER",
          items: {
            create: [
              { orderItemId: f.order.items[0]!.id, quantity: 1, newVariantId: f.variantL.id },
            ],
          },
        },
      });
      ids.push(more.id);
    }
    const results = await Promise.all(ids.map((id) => approve(id)));
    expect(results.every((r) => r.ok)).toBe(true);
    expect(await stockOf(db, f.variantL.id)).toBe(14);
  });

  it("write-off leaves stock alone and every item needs a condition", async () => {
    const f = await pending("RETURN");
    await approve(f.request.id);
    expect(
      await admin.receiveExchangeItems({ requestId: f.request.id, items: [] }, actor),
    ).toMatchObject({ code: "CONDITION_MISSING" });
    expect(await statusOf(f.request.id)).toBe("APPROVED");
    await admin.receiveExchangeItems(
      { requestId: f.request.id, items: [{ itemId: f.itemId, condition: "WRITE_OFF" }] },
      actor,
    );
    expect(await stockOf(db, f.variantM.id)).toBe(0);
    expect(await db.stockMovement.count()).toBe(0);
  });
});
