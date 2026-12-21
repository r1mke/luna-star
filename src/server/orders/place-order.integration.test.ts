/**
 * placeOrder against a real PostgreSQL: the money path. Prices, zone and
 * totals must come from the database, stock changes are atomic, and nothing
 * is written when the order is rejected.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { createVariantFixture, isDatabaseReachable, truncateAll } from "../testing/db-helpers";

// `"use cache"` helpers call cacheTag/cacheLife, which only work inside Next.js.
vi.mock("next/cache", () => ({
  cacheTag: () => {},
  cacheLife: () => {},
  revalidateTag: () => {},
}));

const reachable = await isDatabaseReachable();

describe.skipIf(!reachable)("placeOrder", () => {
  let db: typeof import("../db").db;
  let mod: typeof import("./place-order");
  let rateLimitTesting: typeof import("../rate-limit").__testing;
  let token: typeof import("./order-token");
  let kakanjId: string;
  let sarajevoId: string;
  let ipCounter = 0;
  const nextIp = () => `10.0.0.${++ipCounter}`;

  beforeAll(async () => {
    ({ db } = await import("../db"));
    mod = await import("./place-order");
    ({ __testing: rateLimitTesting } = await import("../rate-limit"));
    token = await import("./order-token");
  });

  beforeEach(async () => {
    await truncateAll(db);
    rateLimitTesting.reset();
    const [kakanj, sarajevo] = await Promise.all([
      db.city.create({ data: { name: "Kakanj", postalCode: "72240", zone: "KAKANJ" } }),
      db.city.create({ data: { name: "Sarajevo", postalCode: "71000", zone: "BIH" } }),
    ]);
    kakanjId = kakanj.id;
    sarajevoId = sarajevo.id;
  });

  afterAll(async () => {
    await truncateAll(db);
  });

  const customer = () => ({
    fullName: "Amra Hodžić",
    email: "Amra@Example.com",
    phone: "062 888 929",
    street: "Branilaca bb",
    cityId: kakanjId,
    note: "Treći sprat",
    acceptTerms: true,
    createAccount: true,
    hp: "",
  });

  const place = (input: unknown, ip = nextIp()) => mod.placeOrder(input, { ip });

  async function stockOf(variantId: string) {
    return (await db.variant.findUniqueOrThrow({ where: { id: variantId } })).stock;
  }

  it("creates the order, snapshot items, status event, stock movement and decrements stock", async () => {
    const { variant, product, color } = await createVariantFixture(db, {
      stock: 5,
      basePrice: 3990,
    });

    const result = await place({
      ...customer(),
      lines: [{ variantId: variant.id, quantity: 2 }],
      expectedTotal: 7980,
    });

    expect(result).toMatchObject({ status: "OK", createAccount: true });
    if (result.status !== "OK") throw new Error("unreachable");
    expect(result.orderNumber).toMatch(/^MS-\d{6}$/);

    const order = await db.order.findUniqueOrThrow({
      where: { id: result.orderId },
      include: { items: true, events: true, stockMovements: true },
    });
    expect(order).toMatchObject({
      number: result.orderNumber,
      status: "NEW",
      fullName: "Amra Hodžić",
      email: "amra@example.com",
      phone: "+38762888929",
      street: "Branilaca bb",
      cityName: "Kakanj",
      postalCode: "72240",
      zone: "KAKANJ",
      customerNote: "Treći sprat",
      subtotal: 7980,
      discountTotal: 0,
      shippingFee: 0,
      total: 7980,
      userId: null,
    });
    expect(order.total).toBe(order.subtotal - order.discountTotal + order.shippingFee);
    expect(order.items).toEqual([
      expect.objectContaining({
        variantId: variant.id,
        productId: product.id,
        productName: product.name,
        colorName: color.name,
        sizeLabel: "M",
        sku: variant.sku,
        unitPrice: 3990,
        finalUnitPrice: 3990,
        discountLabel: null,
        bundleId: null,
        quantity: 2,
      }),
    ]);
    expect(order.events).toEqual([
      expect.objectContaining({ fromStatus: null, toStatus: "NEW", actorUserId: null }),
    ]);
    expect(order.stockMovements).toEqual([
      expect.objectContaining({ variantId: variant.id, delta: -2, reason: "ORDER_PLACED" }),
    ]);
    expect(await stockOf(variant.id)).toBe(3);
  });

  it("links the order to the signed-in customer from the session, never from the input", async () => {
    const { variant } = await createVariantFixture(db, { stock: 5 });
    const user = await db.user.create({ data: { email: "kupac@example.com" } });
    const input = { ...customer(), lines: [{ variantId: variant.id, quantity: 1 }] };

    const own = await mod.placeOrder(input, { ip: nextIp(), userId: user.id });
    const forged = await place({ ...input, userId: user.id });
    if (own.status !== "OK" || forged.status !== "OK") throw new Error("expected two orders");
    const read = (id: string) => db.order.findUniqueOrThrow({ where: { id } });
    expect((await read(own.orderId)).userId).toBe(user.id);
    expect((await read(forged.orderId)).userId).toBeNull();
  });

  it("ignores prices, totals and zones sent by the client", async () => {
    const { variant } = await createVariantFixture(db, { stock: 5, basePrice: 5000 });

    const result = await place({
      ...customer(),
      cityId: sarajevoId,
      lines: [{ variantId: variant.id, quantity: 1, price: 1, unitPrice: 1, finalUnitPrice: 1 }],
      subtotal: 1,
      discountTotal: 0,
      shippingFee: 0,
      total: 1,
      zone: "KAKANJ",
    });

    expect(result.status).toBe("OK");
    if (result.status !== "OK") return;
    const order = await db.order.findUniqueOrThrow({
      where: { id: result.orderId },
      include: { items: true },
    });
    expect(order).toMatchObject({ subtotal: 5000, shippingFee: 1000, total: 6000, zone: "BIH" });
    expect(order.items[0]).toMatchObject({ unitPrice: 5000, finalUnitPrice: 5000 });
  });

  it.each([
    ["Kakanj", () => kakanjId, 0, "KAKANJ"],
    ["Sarajevo", () => sarajevoId, 1000, "BIH"],
  ] as const)("takes the shipping zone from the city (%s)", async (_name, cityId, fee, zone) => {
    const { variant } = await createVariantFixture(db, { stock: 1, basePrice: 2000 });
    const result = await place({
      ...customer(),
      cityId: cityId(),
      lines: [{ variantId: variant.id, quantity: 1 }],
    });
    if (result.status !== "OK") throw new Error(`expected OK, got ${result.status}`);
    const order = await db.order.findUniqueOrThrow({ where: { id: result.orderId } });
    expect(order).toMatchObject({ zone, shippingFee: fee, total: 2000 + fee });
  });

  it("snapshots the best discount from the database", async () => {
    const { variant } = await createVariantFixture(db, { stock: 3, basePrice: 3990 });
    await db.discount.create({
      data: {
        label: "Sve −30%",
        kind: "CAMPAIGN",
        valueType: "PERCENT",
        value: 30,
        scope: "ALL",
      },
    });
    const result = await place({ ...customer(), lines: [{ variantId: variant.id, quantity: 1 }] });
    if (result.status !== "OK") throw new Error(`expected OK, got ${result.status}`);
    const order = await db.order.findUniqueOrThrow({
      where: { id: result.orderId },
      include: { items: true },
    });
    expect(order).toMatchObject({ subtotal: 3990, discountTotal: 1200, total: 2790 });
    expect(order.items[0]).toMatchObject({ finalUnitPrice: 2790, discountLabel: "Sve −30%" });
  });

  it("rejects insufficient stock without writing anything", async () => {
    const ok = await createVariantFixture(db, { stock: 5 });
    const short = await createVariantFixture(db, { stock: 1 });

    const result = await place({
      ...customer(),
      lines: [
        { variantId: ok.variant.id, quantity: 1 },
        { variantId: short.variant.id, quantity: 2 },
      ],
    });

    expect(result).toMatchObject({ status: "OUT_OF_STOCK", variantIds: [short.variant.id] });
    if (result.status === "OUT_OF_STOCK") {
      expect(result.message).toContain(short.product.name);
    }
    expect(await db.order.count()).toBe(0);
    expect(await db.stockMovement.count()).toBe(0);
    expect(await stockOf(ok.variant.id)).toBe(5);
    expect(await stockOf(short.variant.id)).toBe(1);
  });

  it("rejects unpublished and unknown variants", async () => {
    const draft = await createVariantFixture(db, { stock: 5 });
    await db.product.update({ where: { id: draft.product.id }, data: { status: "DRAFT" } });

    const result = await place({
      ...customer(),
      lines: [
        { variantId: draft.variant.id, quantity: 1 },
        { variantId: "does-not-exist", quantity: 1 },
      ],
    });

    expect(result).toMatchObject({
      status: "UNAVAILABLE",
      variantIds: [draft.variant.id, "does-not-exist"],
    });
    expect(await db.order.count()).toBe(0);
    expect(await stockOf(draft.variant.id)).toBe(5);
  });

  it("returns PRICE_CHANGED with the fresh cart when the expected total differs", async () => {
    const { variant } = await createVariantFixture(db, { stock: 5, basePrice: 3990 });

    const result = await place({
      ...customer(),
      cityId: sarajevoId,
      lines: [{ variantId: variant.id, quantity: 1 }],
      expectedTotal: 3990, // shipping to Sarajevo makes it 49,90 KM
    });

    expect(result.status).toBe("PRICE_CHANGED");
    if (result.status === "PRICE_CHANGED") expect(result.cart.total).toBe(4990);
    expect(await db.order.count()).toBe(0);
    expect(await stockOf(variant.id)).toBe(5);

    const retry = await place({
      ...customer(),
      cityId: sarajevoId,
      lines: [{ variantId: variant.id, quantity: 1 }],
      expectedTotal: 4990,
    });
    expect(retry.status).toBe("OK");
  });

  it("rejects an unknown city", async () => {
    const { variant } = await createVariantFixture(db, { stock: 5 });
    const result = await place({
      ...customer(),
      cityId: "no-such-city",
      lines: [{ variantId: variant.id, quantity: 1 }],
    });
    expect(result.status).toBe("INVALID_CITY");
    expect(await db.order.count()).toBe(0);
  });

  it("returns field errors for invalid input", async () => {
    const result = await place({ ...customer(), email: "nije-email", lines: [] });
    expect(result).toMatchObject({
      status: "INVALID",
      fieldErrors: { email: "Neispravna e-mail adresa", lines: "Korpa je prazna" },
    });
  });

  it("rate-limits the 6th attempt from the same IP within 10 minutes", async () => {
    const { variant } = await createVariantFixture(db, { stock: 20 });
    const input = { ...customer(), lines: [{ variantId: variant.id, quantity: 1 }] };
    const ip = "192.0.2.10";
    for (let i = 0; i < 5; i++) expect((await place(input, ip)).status).toBe("OK");
    expect((await place(input, ip)).status).toBe("RATE_LIMITED");
    expect(await db.order.count()).toBe(5);
    expect((await place(input, "192.0.2.11")).status).toBe("OK");
  });

  it("pretends success for a filled honeypot without creating anything", async () => {
    const { variant } = await createVariantFixture(db, { stock: 5 });
    const result = await place({
      ...customer(),
      hp: "https://spam.example",
      lines: [{ variantId: variant.id, quantity: 1 }],
    });
    expect(result.status).toBe("IGNORED");
    expect(await db.order.count()).toBe(0);
    expect(await stockOf(variant.id)).toBe(5);
  });

  it("sells the last piece exactly once under concurrency", async () => {
    const { variant } = await createVariantFixture(db, { stock: 1 });
    const input = { ...customer(), lines: [{ variantId: variant.id, quantity: 1 }] };

    const results = await Promise.all(Array.from({ length: 8 }, () => place(input)));

    expect(results.filter((r) => r.status === "OK")).toHaveLength(1);
    expect(results.filter((r) => r.status === "OUT_OF_STOCK")).toHaveLength(7);
    expect(await db.order.count()).toBe(1);
    expect(await stockOf(variant.id)).toBe(0);
    expect(await db.stockMovement.count()).toBe(1);
  });

  describe("getOrderForConfirmation", () => {
    it("returns details only for a valid cookie of that very order", async () => {
      const { variant } = await createVariantFixture(db, { stock: 5 });
      const input = { ...customer(), lines: [{ variantId: variant.id, quantity: 1 }] };
      const first = await place(input);
      const second = await place(input);
      if (first.status !== "OK" || second.status !== "OK") throw new Error("orders failed");

      const secret = mod.orderLookupSecret();
      const cookie = token.signOrderToken(first.orderId, secret, Date.now());

      const details = await mod.getOrderForConfirmation(first.orderNumber, cookie);
      expect(details).toMatchObject({
        number: first.orderNumber,
        email: "amra@example.com",
        items: [expect.objectContaining({ quantity: 1, isBundle: false })],
      });

      // Guessing another order's number with your own cookie reveals nothing.
      expect(await mod.getOrderForConfirmation(second.orderNumber, cookie)).toBeNull();
      expect(await mod.getOrderForConfirmation(first.orderNumber, undefined)).toBeNull();
      expect(await mod.getOrderForConfirmation(first.orderNumber, `${cookie}x`)).toBeNull();
      const forged = token.signOrderToken(
        first.orderId,
        "another-secret-another-secret-123",
        Date.now(),
      );
      expect(await mod.getOrderForConfirmation(first.orderNumber, forged)).toBeNull();
    });
  });
});
