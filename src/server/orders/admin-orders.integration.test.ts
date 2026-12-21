/** Staff order changes against a real PostgreSQL: transitions, races, stock, returns. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { OrderStatusChange, RecordReturn } from "@/shared/schemas/admin-orders";

import { isDatabaseReachable, truncateAll } from "../testing/db-helpers";
import { createOrder, createTwoSizes, createUser, stockOf } from "./admin-test-fixtures";

const onOrderStatusChanged = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/server/notifications", async (original) => ({
  ...(await original<typeof import("@/server/notifications")>()),
  onOrderStatusChanged,
}));

const reachable = await isDatabaseReachable();

describe.skipIf(!reachable)("admin orders", () => {
  let db: typeof import("../db").db;
  let status: typeof import("./admin-status");
  let returns: typeof import("./admin-returns");
  let actor: { id: string };

  beforeAll(async () => {
    ({ db } = await import("../db"));
    status = await import("./admin-status");
    returns = await import("./admin-returns");
  });
  beforeEach(async () => {
    await truncateAll(db);
    onOrderStatusChanged.mockClear();
    actor = await createUser(db, "STAFF");
  });
  afterAll(async () => {
    await truncateAll(db);
  });

  const change = (
    over: Partial<OrderStatusChange> & Pick<OrderStatusChange, "orderId" | "from" | "to">,
  ) =>
    status.changeOrderStatus(
      { courierName: null, trackingNumber: null, reason: null, ...over },
      actor,
    );

  it("goes NEW → CONFIRMED → PACKED → SHIPPED → DELIVERED with history and one event each", async () => {
    const { variantM, product } = await createTwoSizes(db, 5, 0);
    const lines = [{ variantId: variantM.id, productId: product.id, quantity: 2 }];
    const { id: orderId } = await createOrder(db, { lines });

    expect(await change({ orderId, from: "NEW", to: "CONFIRMED" })).toMatchObject({ ok: true });
    expect(await change({ orderId, from: "CONFIRMED", to: "PACKED" })).toMatchObject({ ok: true });
    expect(await change({ orderId, from: "PACKED", to: "SHIPPED" })).toMatchObject({
      ok: false,
      code: "TRACKING_REQUIRED",
    });
    expect(
      await change({
        orderId,
        from: "PACKED",
        to: "SHIPPED",
        courierName: "EuroExpress",
        trackingNumber: "EE123",
      }),
    ).toMatchObject({ ok: true });
    expect(await change({ orderId, from: "SHIPPED", to: "DELIVERED" })).toMatchObject({ ok: true });

    const order = await db.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { events: { orderBy: { createdAt: "asc" } } },
    });
    expect(order).toMatchObject({
      status: "DELIVERED",
      courierName: "EuroExpress",
      trackingNumber: "EE123",
      shippedAt: expect.any(Date),
      deliveredAt: expect.any(Date),
    });
    expect(order.events.map((e) => [e.fromStatus, e.toStatus, e.actorUserId])).toEqual([
      ["NEW", "CONFIRMED", actor.id],
      ["CONFIRMED", "PACKED", actor.id],
      ["PACKED", "SHIPPED", actor.id],
      ["SHIPPED", "DELIVERED", actor.id],
    ]);
    expect(onOrderStatusChanged).toHaveBeenCalledTimes(4);
    expect(await stockOf(db, variantM.id)).toBe(5);
  });

  it("rejects forbidden, stale, unknown and return transitions without side effects", async () => {
    const { variantM, product } = await createTwoSizes(db, 5, 0);
    const lines = [{ variantId: variantM.id, productId: product.id, quantity: 1 }];
    const { id: orderId } = await createOrder(db, { lines });

    expect(await change({ orderId, from: "NEW", to: "DELIVERED" })).toMatchObject({
      code: "INVALID_TRANSITION",
    });
    expect(await change({ orderId, from: "DELIVERED", to: "RETURNED" })).toMatchObject({
      code: "INVALID_TRANSITION",
    });
    expect(await change({ orderId, from: "CONFIRMED", to: "PACKED" })).toMatchObject({
      code: "STALE",
    });
    expect(await change({ orderId: "nema", from: "NEW", to: "CONFIRMED" })).toMatchObject({
      code: "NOT_FOUND",
    });
    expect(await change({ orderId, from: "NEW", to: "CANCELLED" })).toMatchObject({
      code: "REASON_REQUIRED",
    });
    expect(await db.orderStatusEvent.count()).toBe(0);
    expect(onOrderStatusChanged).not.toHaveBeenCalled();
  });

  it("lets only one of many concurrent changes win and restocks once", async () => {
    const { variantM, product } = await createTwoSizes(db, 3, 0);
    // Two lines of the same variant (bundle split) are restocked together.
    const line = { variantId: variantM.id, productId: product.id };
    const { id: orderId } = await createOrder(db, {
      lines: [
        { ...line, quantity: 1 },
        { ...line, quantity: 1 },
      ],
    });

    const results = await Promise.all([
      ...Array.from({ length: 4 }, () =>
        change({ orderId, from: "NEW", to: "CANCELLED", reason: "Kupac odustao" }),
      ),
      ...Array.from({ length: 4 }, () => change({ orderId, from: "NEW", to: "CONFIRMED" })),
    ]);

    const winners = results.filter((r) => r.ok);
    expect(winners).toHaveLength(1);
    expect(results.filter((r) => !r.ok).every((r) => !r.ok && r.code === "STALE")).toBe(true);
    const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(await db.orderStatusEvent.count({ where: { orderId } })).toBe(1);
    expect(onOrderStatusChanged).toHaveBeenCalledTimes(1);
    expect(await stockOf(db, variantM.id)).toBe(order.status === "CANCELLED" ? 5 : 3);
  });

  it("cancels: stores the reason, restocks and writes the ledger", async () => {
    const { variantM, product } = await createTwoSizes(db, 3, 0);
    const { id: orderId } = await createOrder(db, {
      status: "PACKED",
      lines: [{ variantId: variantM.id, productId: product.id, quantity: 2 }],
    });
    const result = await change({
      orderId,
      from: "PACKED",
      to: "CANCELLED",
      reason: "Kupac odustao",
    });
    expect(result).toEqual({ ok: true, value: { productIds: [product.id] } });
    expect(await stockOf(db, variantM.id)).toBe(5);
    expect(await db.order.findUniqueOrThrow({ where: { id: orderId } })).toMatchObject({
      status: "CANCELLED",
      cancelledReason: "Kupac odustao",
    });
    expect(await db.stockMovement.findMany({ where: { orderId } })).toEqual([
      expect.objectContaining({ delta: 2, reason: "ORDER_CANCELLED", actorUserId: actor.id }),
    ]);
  });

  it("refusal restocks and flags the customer without overwriting an older reason", async () => {
    const { variantM, product } = await createTwoSizes(db, 0, 0);
    const lines = [{ variantId: variantM.id, productId: product.id, quantity: 1 }];
    const customer = await createUser(db);
    const first = await createOrder(db, { status: "SHIPPED", lines, userId: customer.id });
    const second = await createOrder(db, { status: "SHIPPED", lines, userId: customer.id });

    await change({ orderId: first.id, from: "SHIPPED", to: "REFUSED", reason: "Interno" });
    // Staff notes on a refusal are never handed to customer notifications.
    expect(onOrderStatusChanged).toHaveBeenLastCalledWith({
      orderId: first.id,
      from: "SHIPPED",
      to: "REFUSED",
    });
    await change({ orderId: second.id, from: "SHIPPED", to: "REFUSED" });

    expect(await stockOf(db, variantM.id)).toBe(2);
    expect(await db.user.findUniqueOrThrow({ where: { id: customer.id } })).toMatchObject({
      isFlagged: true,
      flaggedReason: `Odbijena pošiljka ${first.number}`,
    });
  });

  it("marks cash on delivery only for delivered orders and can undo it", async () => {
    const { variantM, product } = await createTwoSizes(db, 0, 0);
    const lines = [{ variantId: variantM.id, productId: product.id, quantity: 1 }];
    const shipped = await createOrder(db, { status: "SHIPPED", lines });
    const delivered = await createOrder(db, { status: "DELIVERED", lines });
    const mark = (orderId: string, collected: boolean) =>
      status.setCodCollected({ orderId, collected });

    expect(await mark(shipped.id, true)).toMatchObject({ code: "INVALID_TRANSITION" });
    expect(await mark(delivered.id, true)).toMatchObject({ ok: true });
    expect(await mark(delivered.id, true)).toMatchObject({ code: "STALE" });
    expect(await mark(delivered.id, false)).toMatchObject({ ok: true });
    expect(await mark("nema", true)).toMatchObject({ code: "NOT_FOUND" });
  });

  describe("recordReturn", () => {
    const input = (
      orderId: string,
      items: RecordReturn["items"],
      over: Partial<RecordReturn> = {},
    ): RecordReturn => ({
      orderId,
      items,
      reason: "WRONG_SIZE",
      refundMethod: "CASH_IN_STORE",
      includeShipping: false,
      internalNote: null,
      ...over,
    });

    async function deliveredOrder() {
      const { variantM, variantL, product } = await createTwoSizes(db, 0, 0);
      const order = await createOrder(db, {
        status: "DELIVERED",
        lines: [
          { variantId: variantM.id, productId: product.id, quantity: 2 },
          { variantId: variantL.id, productId: product.id, quantity: 1 },
        ],
      });
      const itemM = order.items.find((i) => i.variantId === variantM.id)!;
      const itemL = order.items.find((i) => i.variantId === variantL.id)!;
      return { order, variantM, variantL, itemM, itemL };
    }

    it("partial then full return: refunds, statuses, restock and write-off", async () => {
      const { order, variantM, variantL, itemM, itemL } = await deliveredOrder();

      const first = await returns.recordReturn(
        input(
          order.id,
          [{ orderItemId: itemM.id, quantity: 1, condition: "RESTOCK", seenReturnable: 2 }],
          { includeShipping: true },
        ),
        actor,
      );
      expect(first).toMatchObject({ ok: true, value: { refundAmount: 2500 + 1000 } });
      expect(await db.order.findUniqueOrThrow({ where: { id: order.id } })).toMatchObject({
        status: "PARTIALLY_RETURNED",
      });

      const rest: RecordReturn["items"] = [
        { orderItemId: itemM.id, quantity: 1, condition: "RESTOCK", seenReturnable: 1 },
        { orderItemId: itemL.id, quantity: 1, condition: "WRITE_OFF", seenReturnable: 1 },
      ];
      expect(
        await returns.recordReturn(input(order.id, rest, { includeShipping: true }), actor),
      ).toMatchObject({ ok: false, code: "SHIPPING_ALREADY_REFUNDED" });
      expect(await returns.recordReturn(input(order.id, rest), actor)).toMatchObject({
        ok: true,
        value: { refundAmount: 5000 },
      });

      const after = await db.order.findUniqueOrThrow({
        where: { id: order.id },
        include: { items: true, exchangeRequests: true, events: true },
      });
      expect(after.status).toBe("RETURNED");
      expect(after.items.every((i) => i.returnedQuantity === i.quantity)).toBe(true);
      expect(after.exchangeRequests).toHaveLength(2);
      expect(after.exchangeRequests[0]).toMatchObject({ type: "RETURN", status: "COMPLETED" });
      expect(after.events).toHaveLength(2);
      expect(await stockOf(db, variantM.id)).toBe(2);
      expect(await stockOf(db, variantL.id)).toBe(0);
      expect(
        await db.stockMovement.aggregate({ _sum: { delta: true }, where: { orderId: order.id } }),
      ).toEqual({ _sum: { delta: 2 } });
    });

    it("records a double-submitted return once", async () => {
      const { order, variantM, itemM } = await deliveredOrder();
      const same = input(order.id, [
        { orderItemId: itemM.id, quantity: 1, condition: "RESTOCK", seenReturnable: 2 },
      ]);
      const results = await Promise.all([1, 2, 3].map(() => returns.recordReturn(same, actor)));
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(await stockOf(db, variantM.id)).toBe(1);
      expect(await db.exchangeRequest.count()).toBe(1);
    });

    it("waits for a customer request being created and then sees its units", async () => {
      const { order, variantL, itemL } = await deliveredOrder();
      const line = {
        orderItemId: itemL.id,
        quantity: 1,
        condition: "RESTOCK" as const,
        seenReturnable: 1,
      };
      let pendingReturn: ReturnType<typeof returns.recordReturn> | undefined;
      // Same lock as create-request.ts: order FOR UPDATE, then insert.
      await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${order.id} FOR UPDATE`;
        pendingReturn = returns.recordReturn(input(order.id, [line]), actor);
        await new Promise((resolve) => setTimeout(resolve, 300));
        await tx.exchangeRequest.create({
          data: {
            orderId: order.id,
            type: "EXCHANGE",
            reason: "WRONG_SIZE",
            items: { create: [{ orderItemId: itemL.id, quantity: 1, newVariantId: variantL.id }] },
          },
        });
      });
      expect(await pendingReturn).toMatchObject({ ok: false, code: "STALE" });
      expect(await stockOf(db, variantL.id)).toBe(0);
      expect(await db.exchangeRequest.count()).toBe(1);
    });

    it("does not take units that are part of an open request, nor undelivered orders", async () => {
      const { order, itemL } = await deliveredOrder();
      await db.exchangeRequest.create({
        data: {
          orderId: order.id,
          type: "RETURN",
          reason: "OTHER",
          items: { create: [{ orderItemId: itemL.id, quantity: 1 }] },
        },
      });
      const line = { orderItemId: itemL.id, quantity: 1, condition: "RESTOCK" as const };
      expect(
        await returns.recordReturn(input(order.id, [{ ...line, seenReturnable: 0 }]), actor),
      ).toMatchObject({ code: "QUANTITY_EXCEEDED" });

      await db.order.update({ where: { id: order.id }, data: { status: "SHIPPED" } });
      expect(
        await returns.recordReturn(input(order.id, [{ ...line, seenReturnable: 0 }]), actor),
      ).toMatchObject({ code: "INVALID_TRANSITION" });
      expect(await db.exchangeRequest.count()).toBe(1);
    });
  });
});
