/**
 * Exchange/return requests against a real PostgreSQL: ownership, the 14-day
 * window, replacement rules and two concurrent requests for the same item.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { MS_PER_DAY } from "@/domain";
import type { ExchangeRequestInput } from "@/shared/schemas/exchange-request";

import {
  createVariantFixture,
  isDatabaseReachable,
  orderData,
  truncateAll,
} from "../testing/db-helpers";

vi.mock("next/cache", () => ({ cacheTag: () => {}, cacheLife: () => {} }));
const notified = vi.hoisted(() => ({ ids: [] as string[] }));
vi.mock("@/server/notifications", async (original) => ({
  ...(await original<typeof import("@/server/notifications")>()),
  onExchangeRequested: async ({ requestId }: { requestId: string }) => {
    notified.ids.push(requestId);
    throw new Error("mail server down"); // must never fail the request
  },
}));

const reachable = await isDatabaseReachable();
const NOW = new Date("2026-12-20T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * MS_PER_DAY);

describe.skipIf(!reachable)("createExchangeRequest", () => {
  let db: typeof import("../db").db;
  let mod: typeof import("./create-request");
  let queries: typeof import("./customer-queries");
  let rl: typeof import("../rate-limit").__testing;
  let orderSeq = 0;

  beforeAll(async () => {
    ({ db } = await import("../db"));
    mod = await import("./create-request");
    queries = await import("./customer-queries");
    ({ __testing: rl } = await import("../rate-limit"));
  });
  beforeEach(async () => {
    await truncateAll(db);
    rl.reset();
    notified.ids.length = 0;
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    await truncateAll(db);
  });

  const createUser = (email: string) =>
    db.user.create({ data: { email, emailVerified: new Date() } });

  /** A delivered order with `quantity` pieces of one variant; a second size "L" has `lStock`. */
  async function deliveredOrder(
    userId: string | null,
    { quantity = 1, lStock = 5, deliveredAt = daysAgo(1) } = {},
  ) {
    const fx = await createVariantFixture(db, { stock: 5 });
    const sizeL = await db.size.create({
      data: { systemId: fx.system.id, label: "L", position: 1 },
    });
    const variantL = await db.variant.create({
      data: {
        productId: fx.product.id,
        colorId: fx.color.id,
        sizeId: sizeL.id,
        sku: `${fx.variant.sku}-L`,
        stock: lStock,
      },
    });
    const order = await db.order.create({
      data: {
        ...orderData(`MS-${String(++orderSeq).padStart(6, "0")}`),
        userId,
        status: "DELIVERED",
        deliveredAt,
        internalNote: "TAJNA narudžba",
        items: {
          create: {
            variantId: fx.variant.id,
            productId: fx.product.id,
            productName: fx.product.name,
            colorName: fx.color.name,
            sizeLabel: "M",
            sku: fx.variant.sku,
            unitPrice: 2990,
            finalUnitPrice: 2990,
            quantity,
          },
        },
      },
      include: { items: true },
    });
    return { ...fx, order, item: order.items[0]!, variantL };
  }

  type Fixture = Awaited<ReturnType<typeof deliveredOrder>>;
  const exchangeInput = (f: Fixture, over: Partial<ExchangeRequestInput> = {}) => ({
    orderNumber: f.order.number,
    type: "EXCHANGE" as const,
    reason: "WRONG_SIZE" as const,
    note: "Prevelika",
    items: [{ orderItemId: f.item.id, quantity: 1, newVariantId: f.variantL.id }],
    ...over,
  });
  const create = (input: unknown, userId: string, now = NOW) =>
    mod.createExchangeRequest(input, { userId, now });

  it("creates the request with an event, without touching stock, and survives a failed e-mail", async () => {
    const user = await createUser("amra@example.com");
    const f = await deliveredOrder(user.id);
    const result = await create(exchangeInput(f), user.id);
    expect(result.status).toBe("OK");

    const [request] = await db.exchangeRequest.findMany({ include: { items: true, events: true } });
    expect(request).toMatchObject({
      orderId: f.order.id,
      userId: user.id,
      type: "EXCHANGE",
      status: "PENDING",
      reason: "WRONG_SIZE",
      customerNote: "Prevelika",
    });
    expect(request!.items).toEqual([
      expect.objectContaining({
        orderItemId: f.item.id,
        quantity: 1,
        newVariantId: f.variantL.id,
      }),
    ]);
    expect(request!.events).toEqual([
      expect.objectContaining({ fromStatus: null, toStatus: "PENDING", actorUserId: user.id }),
    ]);
    expect((await db.variant.findUniqueOrThrow({ where: { id: f.variantL.id } })).stock).toBe(5);
    expect(await db.stockMovement.count()).toBe(0);
    expect(notified.ids).toEqual([request!.id]);
  });

  it("a return never stores a replacement variant", async () => {
    const user = await createUser("amra@example.com");
    const f = await deliveredOrder(user.id);
    expect((await create(exchangeInput(f, { type: "RETURN" }), user.id)).status).toBe("OK");
    expect(await db.exchangeRequestItem.findFirst()).toMatchObject({ newVariantId: null });
  });

  it("rejects orders of other customers and guest orders (IDOR)", async () => {
    const [owner, attacker] = await Promise.all([
      createUser("vlasnik@example.com"),
      createUser("napadac@example.com"),
    ]);
    const foreign = await deliveredOrder(owner.id);
    const guest = await deliveredOrder(null);
    const own = await deliveredOrder(attacker.id);

    expect((await create(exchangeInput(foreign), attacker.id)).status).toBe("NOT_FOUND");
    expect((await create(exchangeInput(guest), attacker.id)).status).toBe("NOT_FOUND");
    // Own order number with someone else's order line.
    const mixed = exchangeInput(foreign, { orderNumber: own.order.number });
    expect((await create(mixed, attacker.id)).status).toBe("NOT_FOUND");
    expect(await db.exchangeRequest.count()).toBe(0);

    // Reads are scoped the same way.
    const ok = await create(exchangeInput(foreign), owner.id);
    if (ok.status !== "OK") throw new Error("unreachable");
    expect(await queries.getRequest(attacker.id, ok.requestId)).toBeNull();
    expect(await queries.getRequest(owner.id, ok.requestId)).not.toBeNull();
    expect((await queries.listRequests(attacker.id, 1)).total).toBe(0);
    expect(await queries.getRequestForm(attacker.id, foreign.order.number, NOW)).toBeNull();
  });

  it("enforces the window from settings on the server", async () => {
    const user = await createUser("amra@example.com");
    const f = await deliveredOrder(user.id, { deliveredAt: daysAgo(14), quantity: 2 });
    expect(await create(exchangeInput(f), user.id)).toEqual({
      status: "NOT_ELIGIBLE",
      message: "Rok za zamjenu ili povrat je istekao.",
    });
    // One millisecond earlier is still fine.
    expect((await create(exchangeInput(f), user.id, new Date(NOW.getTime() - 1))).status).toBe(
      "OK",
    );
    await db.setting.create({ data: { key: "exchange.window_days", value: "30" } });
    expect((await create(exchangeInput(f), user.id)).status).toBe("OK");
  });

  it("rejects undelivered orders, and hygiene items unless damaged or wrongly sent", async () => {
    const user = await createUser("amra@example.com");
    const shipped = await deliveredOrder(user.id);
    await db.order.update({
      where: { id: shipped.order.id },
      data: { status: "SHIPPED", deliveredAt: null },
    });
    expect((await create(exchangeInput(shipped), user.id)).status).toBe("NOT_ELIGIBLE");

    const underwear = await deliveredOrder(user.id);
    await db.category.update({
      where: { id: underwear.category.id },
      data: { exchangeable: false },
    });
    for (const reason of ["WRONG_SIZE", "NOT_SUITABLE", "OTHER"] as const) {
      expect((await create(exchangeInput(underwear, { reason }), user.id)).status).toBe(
        "NOT_ELIGIBLE",
      );
    }
    expect(await db.exchangeRequest.count()).toBe(0);
    expect((await create(exchangeInput(underwear, { reason: "DAMAGED" }), user.id)).status).toBe(
      "OK",
    );
    const wrong = await deliveredOrder(user.id);
    await db.category.update({ where: { id: wrong.category.id }, data: { exchangeable: false } });
    const wrongItem = exchangeInput(wrong, { type: "RETURN", reason: "WRONG_ITEM" });
    expect((await create(wrongItem, user.id)).status).toBe("OK");
  });

  it("the replacement must be another variant of the same product, in stock", async () => {
    const user = await createUser("amra@example.com");
    const f = await deliveredOrder(user.id, { quantity: 2, lStock: 1 });
    const other = await createVariantFixture(db, { stock: 9 });
    const attempt = (newVariantId: string, quantity = 1) =>
      create(
        exchangeInput(f, { items: [{ orderItemId: f.item.id, quantity, newVariantId }] }),
        user.id,
      );
    for (const id of [other.variant.id, f.variant.id, "nepostojeci"]) {
      expect((await attempt(id)).status).toBe("REPLACEMENT_UNAVAILABLE");
    }
    expect((await attempt(f.variantL.id, 2)).status).toBe("REPLACEMENT_UNAVAILABLE");
    expect((await attempt(f.variantL.id, 1)).status).toBe("OK");
  });

  it("two concurrent requests for the same item: exactly one succeeds", async () => {
    const user = await createUser("amra@example.com");
    for (let round = 0; round < 5; round++) {
      rl.reset();
      const f = await deliveredOrder(user.id);
      const results = await Promise.all([
        create(exchangeInput(f), user.id),
        create(exchangeInput(f, { type: "RETURN" }), user.id),
        create(exchangeInput(f), user.id),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual(["NOT_ELIGIBLE", "NOT_ELIGIBLE", "OK"]);
      expect(await db.exchangeRequest.count({ where: { orderId: f.order.id } })).toBe(1);
    }
  });

  it("a rejected request frees the units again", async () => {
    const user = await createUser("amra@example.com");
    const f = await deliveredOrder(user.id);
    expect((await create(exchangeInput(f), user.id)).status).toBe("OK");
    expect((await create(exchangeInput(f), user.id)).status).toBe("NOT_ELIGIBLE");
    await db.exchangeRequest.updateMany({ data: { status: "REJECTED" } });
    expect((await create(exchangeInput(f), user.id)).status).toBe("OK");
  });

  it("validates input and limits the number of requests", async () => {
    const user = await createUser("amra@example.com");
    const f = await deliveredOrder(user.id);
    expect((await create(exchangeInput(f, { items: [] }), user.id)).status).toBe("INVALID");
    expect((await create(null, user.id)).status).toBe("INVALID");
    for (let i = 2; i < mod.EXCHANGE_RATE_LIMIT.limit; i++) await create(null, user.id);
    expect((await create(exchangeInput(f), user.id)).status).toBe("RATE_LIMITED");
  });

  it("customer reads never contain internal notes and list only in-stock replacements", async () => {
    const user = await createUser("amra@example.com");
    const f = await deliveredOrder(user.id);
    const form = await queries.getRequestForm(user.id, f.order.number, NOW);
    expect(form!.items[0]).toMatchObject({ remaining: 1, exchangeable: true });
    expect(form!.items[0]!.options.map((o) => o.id)).toEqual([f.variantL.id]);
    await db.variant.update({ where: { id: f.variantL.id }, data: { stock: 0 } });
    const soldOut = await queries.getRequestForm(user.id, f.order.number, NOW);
    expect(soldOut!.items[0]!.options).toEqual([]);

    await db.variant.update({ where: { id: f.variantL.id }, data: { stock: 1 } });
    const created = await create(exchangeInput(f), user.id);
    if (created.status !== "OK") throw new Error("unreachable");
    const staff = await db.user.create({
      data: { email: "radnik@example.com", name: "Radnik Tajni", role: "STAFF" },
    });
    await db.exchangeRequest.update({
      where: { id: created.requestId },
      data: {
        status: "REJECTED",
        internalNote: "TAJNA zahtjev",
        decisionMessage: "Artikal je nošen.",
        decidedByUserId: staff.id,
        events: {
          create: {
            fromStatus: "PENDING",
            toStatus: "REJECTED",
            actorUserId: staff.id,
            note: "TAJNA događaj",
          },
        },
      },
    });
    const detail = await queries.getRequest(user.id, created.requestId);
    expect(detail).toMatchObject({ status: "REJECTED", decisionMessage: "Artikal je nošen." });
    expect(detail!.events.map((e) => e.status)).toEqual(["PENDING", "REJECTED"]);
    const json = JSON.stringify([detail, form]);
    expect(json).not.toMatch(/TAJNA|Tajni/);
    expect(json).not.toContain(staff.id);
  });
});
