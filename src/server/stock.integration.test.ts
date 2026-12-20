/**
 * Atomic stock reservation against a real PostgreSQL, including the phase-1
 * acceptance criterion: 20 concurrent orders for the last piece → exactly 1 wins.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  createVariantFixture,
  isDatabaseReachable,
  orderData,
  truncateAll,
} from "./testing/db-helpers";

const reachable = await isDatabaseReachable();

describe.skipIf(!reachable)("server/stock", () => {
  let db: typeof import("./db").db;
  let stock: typeof import("./stock");
  let nextOrderNumber: typeof import("./orders/order-number").nextOrderNumber;

  beforeAll(async () => {
    ({ db } = await import("./db"));
    stock = await import("./stock");
    ({ nextOrderNumber } = await import("./orders/order-number"));
  });

  beforeEach(async () => {
    await truncateAll(db);
  });

  afterAll(async () => {
    await truncateAll(db);
  });

  /** One checkout: reserve stock and create the order in a single transaction. */
  function placeOrder(variantId: string, quantity = 1) {
    return db.$transaction(
      async (tx) => {
        const number = await nextOrderNumber(tx);
        const order = await tx.order.create({ data: orderData(number) });
        await stock.reserveStock(tx, [{ variantId, quantity }], { orderId: order.id });
        return order;
      },
      { maxWait: 20_000, timeout: 20_000 },
    );
  }

  async function runConcurrentOrders(initialStock: number, attempts: number) {
    const { variant } = await createVariantFixture(db, { stock: initialStock });
    const results = await Promise.allSettled(
      Array.from({ length: attempts }, () => placeOrder(variant.id)),
    );
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    const after = await db.variant.findUniqueOrThrow({ where: { id: variant.id } });
    const movements = await db.stockMovement.findMany({ where: { variantId: variant.id } });
    const orders = await db.order.count();
    return { fulfilled, rejected, after, movements, orders };
  }

  it("20 concurrent orders for the last piece: exactly 1 succeeds", async () => {
    const { fulfilled, rejected, after, movements, orders } = await runConcurrentOrders(1, 20);

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(19);
    for (const r of rejected) expect(r.reason).toBeInstanceOf(stock.OutOfStockError);
    expect(after.stock).toBe(0);
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({ delta: -1, reason: "ORDER_PLACED" });
    expect(orders).toBe(1);
  });

  it("20 concurrent orders for 5 pieces: exactly 5 succeed", async () => {
    const { fulfilled, rejected, after, movements, orders } = await runConcurrentOrders(5, 20);

    expect(fulfilled).toHaveLength(5);
    expect(rejected).toHaveLength(15);
    for (const r of rejected) expect(r.reason).toBeInstanceOf(stock.OutOfStockError);
    expect(after.stock).toBe(0);
    expect(movements).toHaveLength(5);
    expect(orders).toBe(5);
  });

  it("rolls back every line when one variant is short and lists the short variants", async () => {
    const a = await createVariantFixture(db, { stock: 3 });
    const b = await createVariantFixture(db, { stock: 1 });

    const attempt = db.$transaction((tx) =>
      stock.reserveStock(tx, [
        { variantId: a.variant.id, quantity: 2 },
        { variantId: b.variant.id, quantity: 2 },
      ]),
    );

    await expect(attempt).rejects.toMatchObject({ variantIds: [b.variant.id] });
    expect((await db.variant.findUniqueOrThrow({ where: { id: a.variant.id } })).stock).toBe(3);
    expect(await db.stockMovement.count()).toBe(0);
  });

  it("merges duplicate lines of the same variant", async () => {
    const { variant } = await createVariantFixture(db, { stock: 5 });
    await db.$transaction((tx) =>
      stock.reserveStock(tx, [
        { variantId: variant.id, quantity: 2 },
        { variantId: variant.id, quantity: 1 },
      ]),
    );
    expect((await db.variant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(2);
    expect(await db.stockMovement.findMany({ where: { variantId: variant.id } })).toEqual([
      expect.objectContaining({ delta: -3, reason: "ORDER_PLACED" }),
    ]);
  });

  it("releaseStock restores stock and records the reason", async () => {
    const { variant } = await createVariantFixture(db, { stock: 2 });
    const order = await placeOrder(variant.id, 2);

    await db.$transaction((tx) =>
      stock.releaseStock(tx, [{ variantId: variant.id, quantity: 2 }], "ORDER_CANCELLED", {
        orderId: order.id,
      }),
    );

    expect((await db.variant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(2);
    const movements = await db.stockMovement.findMany({
      where: { orderId: order.id },
      orderBy: { createdAt: "asc" },
    });
    expect(movements.map((m) => [m.reason, m.delta])).toEqual([
      ["ORDER_PLACED", -2],
      ["ORDER_CANCELLED", 2],
    ]);
  });

  it("adjustStock corrects stock but can never go below zero", async () => {
    const { variant } = await createVariantFixture(db, { stock: 2 });

    await expect(
      db.$transaction((tx) => stock.adjustStock(tx, variant.id, 3, null, "Nova isporuka")),
    ).resolves.toBe(5);
    await expect(
      db.$transaction((tx) => stock.adjustStock(tx, variant.id, -6, null, "Inventura")),
    ).rejects.toBeInstanceOf(stock.OutOfStockError);
    await expect(
      db.$transaction((tx) => stock.adjustStock(tx, variant.id, -5, null, "Inventura")),
    ).resolves.toBe(0);

    const movements = await db.stockMovement.findMany({
      where: { variantId: variant.id },
      orderBy: { createdAt: "asc" },
    });
    expect(movements.map((m) => m.delta)).toEqual([3, -5]);
    expect(movements.every((m) => m.reason === "MANUAL_ADJUSTMENT")).toBe(true);
  });

  it("adjustStock reports an unknown variant", async () => {
    await expect(
      db.$transaction((tx) => stock.adjustStock(tx, "does-not-exist", 1, null)),
    ).rejects.toBeInstanceOf(stock.VariantNotFoundError);
  });

  it("rejects non-positive quantities before touching the database", async () => {
    const { variant } = await createVariantFixture(db, { stock: 2 });
    await expect(
      db.$transaction((tx) => stock.reserveStock(tx, [{ variantId: variant.id, quantity: 0 }])),
    ).rejects.toBeInstanceOf(RangeError);
  });
});
