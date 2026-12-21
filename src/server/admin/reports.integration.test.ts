/** Reports, lists and search against a real PostgreSQL. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { OrderListQuery } from "@/shared/schemas/admin-orders";

import { createOrder, createTwoSizes, createUser } from "../orders/admin-test-fixtures";
import { isDatabaseReachable, truncateAll } from "../testing/db-helpers";

vi.mock("next/cache", () => ({ cacheTag: () => {}, cacheLife: () => {} }));

const reachable = await isDatabaseReachable();

describe.skipIf(!reachable)("admin reads", () => {
  let db: typeof import("../db").db;

  beforeAll(async () => {
    ({ db } = await import("../db"));
  });
  beforeEach(() => truncateAll(db));
  afterAll(() => truncateAll(db));

  const listQuery: OrderListQuery = {
    status: null,
    zone: null,
    from: null,
    to: null,
    q: null,
    page: 1,
  };

  it("puts sales and refunds on Sarajevo days and ignores undelivered orders", async () => {
    const reports = await import("./reports");
    const { variantM, product } = await createTwoSizes(db, 0, 0);
    const lines = [{ variantId: variantM.id, productId: product.id, quantity: 2 }];
    const a = await createOrder(db, { status: "DELIVERED", lines });
    const b = await createOrder(db, { status: "DELIVERED", lines });
    await createOrder(db, { status: "SHIPPED", lines });
    // 23:30 UTC on 30 June is already 1 July in Sarajevo (UTC+2).
    await db.order.update({
      where: { id: a.id },
      data: { deliveredAt: new Date("2026-06-30T23:30:00Z") },
    });
    await db.order.update({
      where: { id: b.id },
      data: { deliveredAt: new Date("2026-06-30T21:30:00Z"), status: "PARTIALLY_RETURNED" },
    });
    await db.orderItem.updateMany({ where: { orderId: b.id }, data: { returnedQuantity: 1 } });
    await db.exchangeRequest.create({
      data: {
        orderId: b.id,
        type: "RETURN",
        status: "COMPLETED",
        reason: "DAMAGED",
        refundAmount: 2500,
        refundedAt: new Date("2026-07-02T10:00:00Z"),
        createdAt: new Date("2026-07-02T10:00:00Z"),
        items: { create: [{ orderItemId: b.items[0]!.id, quantity: 1 }] },
      },
    });

    const july = { from: "2026-07-01", to: "2026-07-31" };
    const revenue = await reports.getRevenueReport({ ...july, group: "dan" });
    expect(revenue.rows).toEqual([
      { period: "2026-07-01", orders: 1, goods: 5000, shipping: 1000, refunds: 0, net: 6000 },
      { period: "2026-07-02", orders: 0, goods: 0, shipping: 0, refunds: 2500, net: -2500 },
    ]);
    const both = { from: "2026-06-01", to: "2026-07-31" };
    expect(
      (await reports.getRevenueReport({ ...both, group: "mjesec" })).rows.map((r) => r.period),
    ).toEqual(["2026-06", "2026-07"]);

    const expected = [{ name: product.name, sold: 4, returned: 1, revenue: 7500 }];
    expect(await reports.getBestSellers(both, 10)).toEqual(expected);
    expect(await reports.getCategoryReport(both)).toEqual([{ ...expected[0], name: "Test" }]);

    await db.orderStatusEvent.create({
      data: {
        orderId: a.id,
        toStatus: "REFUSED",
        createdAt: new Date("2026-07-05T10:00:00Z"),
      },
    });
    expect(await reports.getReturnsReport(july)).toEqual({
      requests: [{ type: "RETURN", reason: "DAMAGED", count: 1, units: 1, refunded: 2500 }],
      refused: { count: 1, total: 6000 },
      cancelled: { count: 0, total: 0 },
    });
  });

  it("filters and searches orders", async () => {
    const { listOrders } = await import("./orders");
    const { variantM, product } = await createTwoSizes(db, 0, 0);
    const lines = [{ variantId: variantM.id, productId: product.id, quantity: 1 }];
    const order = await createOrder(db, { lines });
    await db.order.update({
      where: { id: order.id },
      data: {
        fullName: "Đenana Hodžić",
        email: "denana@example.com",
        phone: "+38761555444",
        createdAt: new Date("2026-12-20T23:30:00Z"),
      },
    });
    await createOrder(db, { status: "SHIPPED", lines });

    const find = async (over: Partial<OrderListQuery>) =>
      (await listOrders({ ...listQuery, ...over })).items.map((o) => o.id);
    for (const q of [
      order.number,
      order.number.toLowerCase(),
      "hodzic djenana",
      "DENANA@example",
      "061 555 444",
      "+387 61 555",
    ]) {
      expect(await find({ q }), q).toEqual([order.id]);
    }
    expect(await find({ q: "nepostojeci" })).toEqual([]);
    // 23:30 UTC on 20 December is 21 December in Sarajevo.
    expect(await find({ from: "2026-12-21", to: "2026-12-21" })).toContain(order.id);
    expect(await find({ to: "2026-12-20" })).not.toContain(order.id);
    expect((await listOrders({ ...listQuery, page: 99 })).page).toBe(1);
  });

  it("lists customers and joins their guest orders by e-mail", async () => {
    const { getCustomerDetail, listCustomers } = await import("./customers");
    const { variantM, product } = await createTwoSizes(db, 0, 0);
    const lines = [{ variantId: variantM.id, productId: product.id, quantity: 1 }];
    const customer = await createUser(db);
    await createUser(db, "OWNER");
    await createOrder(db, { status: "DELIVERED", lines, userId: customer.id });
    const guest = await createOrder(db, { status: "REFUSED", lines });
    await db.order.update({ where: { id: guest.id }, data: { email: customer.email } });

    const all = await listCustomers({ filter: null, q: null, page: 1 });
    expect(all.items.map((u) => u.id)).toEqual([customer.id]);
    expect((await listCustomers({ filter: "osoblje", q: null, page: 1 })).total).toBe(1);

    const detail = await getCustomerDetail(customer.id);
    expect(detail!.history.stats).toEqual({
      orderCount: 2,
      spent: 3500,
      refusedCount: 1,
      cancelledCount: 0,
    });
    expect(await getCustomerDetail("nema")).toBeNull();
  });

  it("dashboard counts work on empty and filled data", async () => {
    const { getDashboard } = await import("./dashboard");
    expect(await getDashboard()).toMatchObject({ newOrders: 0, cod: { total: 0, count: 0 } });
    const { variantM, product } = await createTwoSizes(db, 3, 50);
    const lines = [{ variantId: variantM.id, productId: product.id, quantity: 1 }];
    await createOrder(db, { lines });
    await createOrder(db, { status: "SHIPPED", lines });
    await createOrder(db, { status: "DELIVERED", lines });
    expect(await getDashboard()).toMatchObject({
      newOrders: 1,
      revenue: { orders: 1, net: 3500 },
      cod: { total: 7000, count: 2 },
      lowStockCount: 1,
    });
  });
});
