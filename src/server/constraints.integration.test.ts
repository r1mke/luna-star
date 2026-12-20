/**
 * The database is the last line of defence (CLAUDE.md rule 2): it must reject
 * invalid rows even when the application is bypassed. Numeric CHECK bounds are
 * probed at the exact boundaries taken from limits.ts, so this file is also the
 * consistency test between limits.ts and the hand-written CHECK constraints.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { LIMITS } from "@/shared/limits";

import {
  createVariantFixture,
  isDatabaseReachable,
  orderData,
  truncateAll,
} from "./testing/db-helpers";

const reachable = await isDatabaseReachable();

/** Asserts the promise fails because of the named constraint. */
async function expectViolation(promise: Promise<unknown>, constraint: string): Promise<void> {
  const error = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  expect(error, `expected "${constraint}" to reject the row`).toBeDefined();
  const text = `${String(error)} ${JSON.stringify(error)}`;
  expect(text).toContain(constraint);
}

describe.skipIf(!reachable)("database constraints", () => {
  let db: typeof import("./db").db;

  beforeAll(async () => {
    ({ db } = await import("./db"));
  });

  beforeEach(async () => {
    await truncateAll(db);
  });

  afterAll(async () => {
    await truncateAll(db);
  });

  describe("Variant.stock: 0 … STOCK_MAX", () => {
    it("accepts the bounds", async () => {
      const { variant } = await createVariantFixture(db, { stock: 0 });
      await expect(
        db.variant.update({ where: { id: variant.id }, data: { stock: LIMITS.STOCK_MAX } }),
      ).resolves.toMatchObject({ stock: LIMITS.STOCK_MAX });
    });

    it("rejects negative stock and stock above STOCK_MAX", async () => {
      const { variant } = await createVariantFixture(db, { stock: 0 });
      await expectViolation(
        db.variant.update({ where: { id: variant.id }, data: { stock: -1 } }),
        "Variant_stock_check",
      );
      await expectViolation(
        db.variant.update({ where: { id: variant.id }, data: { stock: LIMITS.STOCK_MAX + 1 } }),
        "Variant_stock_check",
      );
    });
  });

  describe("prices: PRICE_MIN … PRICE_MAX", () => {
    it("Product.basePrice", async () => {
      const { product } = await createVariantFixture(db, { stock: 1 });
      const setPrice = (basePrice: number) =>
        db.product.update({ where: { id: product.id }, data: { basePrice } });

      await expect(setPrice(LIMITS.PRICE_MIN)).resolves.toBeDefined();
      await expect(setPrice(LIMITS.PRICE_MAX)).resolves.toBeDefined();
      await expectViolation(setPrice(LIMITS.PRICE_MIN - 1), "Product_basePrice_check");
      await expectViolation(setPrice(LIMITS.PRICE_MAX + 1), "Product_basePrice_check");
    });

    it("Variant.priceOverride and Bundle.price", async () => {
      const { variant } = await createVariantFixture(db, { stock: 1 });
      await expectViolation(
        db.variant.update({ where: { id: variant.id }, data: { priceOverride: 0 } }),
        "Variant_priceOverride_check",
      );
      await expectViolation(
        db.bundle.create({ data: { name: "Komplet", slug: "komplet", price: 0 } }),
        "Bundle_price_check",
      );
    });
  });

  describe("Discount.value", () => {
    const discount = (valueType: "PERCENT" | "FIXED", value: number) =>
      db.discount.create({
        data: { label: "Test", kind: "CAMPAIGN", valueType, value, scope: "ALL" },
      });

    it("PERCENT accepts DISCOUNT_PERCENT_MIN … DISCOUNT_PERCENT_MAX", async () => {
      await expect(discount("PERCENT", LIMITS.DISCOUNT_PERCENT_MIN)).resolves.toBeDefined();
      await expect(discount("PERCENT", LIMITS.DISCOUNT_PERCENT_MAX)).resolves.toBeDefined();
    });

    it("PERCENT rejects 0, MAX + 1 and 95 %", async () => {
      await expectViolation(
        discount("PERCENT", LIMITS.DISCOUNT_PERCENT_MIN - 1),
        "Discount_value_check",
      );
      await expectViolation(
        discount("PERCENT", LIMITS.DISCOUNT_PERCENT_MAX + 1),
        "Discount_value_check",
      );
      await expectViolation(discount("PERCENT", 95), "Discount_value_check");
    });

    it("FIXED must be a positive amount", async () => {
      await expect(discount("FIXED", 1000)).resolves.toBeDefined();
      await expectViolation(discount("FIXED", 0), "Discount_value_check");
    });

    it("weekdays are ISO 1–7 and required for WEEKLY", async () => {
      const weekly = (weekdays: number[]) =>
        db.discount.create({
          data: {
            label: "Utorak",
            kind: "WEEKLY",
            valueType: "PERCENT",
            value: 30,
            scope: "ALL",
            weekdays,
          },
        });
      await expect(weekly([2])).resolves.toBeDefined();
      await expectViolation(weekly([0]), "Discount_weekdays_check");
      await expectViolation(weekly([8]), "Discount_weekdays_check");
      await expectViolation(weekly([]), "Discount_weekly_has_weekdays_check");
    });

    it("endsAt must be after startsAt", async () => {
      const at = new Date("2026-01-10T10:00:00Z");
      await expectViolation(
        db.discount.create({
          data: {
            label: "X",
            kind: "CAMPAIGN",
            valueType: "PERCENT",
            value: 10,
            scope: "ALL",
            startsAt: at,
            endsAt: at,
          },
        }),
        "Discount_period_check",
      );
    });
  });

  describe("orders", () => {
    it("quantity is 1 … QUANTITY_MAX and returnedQuantity 0 … quantity", async () => {
      const { variant, product } = await createVariantFixture(db, { stock: 1 });
      const order = await db.order.create({ data: orderData("MS-000001") });
      const item = (quantity: number, returnedQuantity = 0) =>
        db.orderItem.create({
          data: {
            orderId: order.id,
            variantId: variant.id,
            productId: product.id,
            productName: product.name,
            colorName: "Teget",
            sku: variant.sku,
            unitPrice: 2990,
            finalUnitPrice: 2990,
            quantity,
            returnedQuantity,
          },
        });

      await expect(item(1)).resolves.toBeDefined();
      await expect(item(LIMITS.QUANTITY_MAX, LIMITS.QUANTITY_MAX)).resolves.toBeDefined();
      await expectViolation(item(0), "OrderItem_quantity_check");
      await expectViolation(item(LIMITS.QUANTITY_MAX + 1), "OrderItem_quantity_check");
      await expectViolation(item(2, 3), "OrderItem_returnedQuantity_check");
      await expectViolation(item(2, -1), "OrderItem_returnedQuantity_check");
    });

    it("final unit price cannot exceed the unit price", async () => {
      const { variant, product } = await createVariantFixture(db, { stock: 1 });
      const order = await db.order.create({ data: orderData("MS-000002") });
      await expectViolation(
        db.orderItem.create({
          data: {
            orderId: order.id,
            variantId: variant.id,
            productId: product.id,
            productName: product.name,
            colorName: "Teget",
            sku: variant.sku,
            unitPrice: 1000,
            finalUnitPrice: 1500,
            quantity: 1,
          },
        }),
        "OrderItem_prices_check",
      );
    });

    it("total must equal subtotal - discountTotal + shippingFee", async () => {
      await expect(
        db.order.create({
          data: {
            ...orderData("MS-000003"),
            subtotal: 5000,
            discountTotal: 1500,
            shippingFee: 1000,
            total: 4500,
          },
        }),
      ).resolves.toBeDefined();
      await expectViolation(
        db.order.create({ data: { ...orderData("MS-000004"), total: 1 } }),
        "Order_total_check",
      );
      await expectViolation(
        db.order.create({
          data: { ...orderData("MS-000005"), subtotal: 1000, discountTotal: 2000, total: -1000 },
        }),
        "Order_amounts_check",
      );
    });

    it("order number format and lower-case e-mail", async () => {
      await expectViolation(
        db.order.create({ data: orderData("12345") }),
        "Order_number_format_check",
      );
      await expectViolation(
        db.order.create({ data: { ...orderData("MS-000006"), email: "Amra@Example.com" } }),
        "Order_email_lowercase_check",
      );
    });

    it("ExchangeRequestItem.quantity is 1 … QUANTITY_MAX", async () => {
      const { variant, product } = await createVariantFixture(db, { stock: 1 });
      const order = await db.order.create({ data: orderData("MS-000007") });
      const orderItem = await db.orderItem.create({
        data: {
          orderId: order.id,
          variantId: variant.id,
          productId: product.id,
          productName: product.name,
          colorName: "Teget",
          sku: variant.sku,
          unitPrice: 2990,
          finalUnitPrice: 2990,
          quantity: 1,
        },
      });
      const request = await db.exchangeRequest.create({
        data: { orderId: order.id, type: "RETURN", reason: "NOT_SUITABLE" },
      });
      await expectViolation(
        db.exchangeRequestItem.create({
          data: { requestId: request.id, orderItemId: orderItem.id, quantity: 0 },
        }),
        "ExchangeRequestItem_quantity_check",
      );
    });
  });

  describe("other rules", () => {
    it("color hex must be #RRGGBB", async () => {
      await expect(
        db.color.create({ data: { name: "Teget", hex: "#1f2d4F" } }),
      ).resolves.toBeDefined();
      await expectViolation(
        db.color.create({ data: { name: "Loša", hex: "1F2D4FF" } }),
        "Color_hex_check",
      );
      await expectViolation(
        db.color.create({ data: { name: "Loša 2", hex: "#GGGGGG" } }),
        "Color_hex_check",
      );
    });

    it("user e-mail must be lower-case", async () => {
      await expect(db.user.create({ data: { email: "kupac@example.com" } })).resolves.toBeDefined();
      await expectViolation(
        db.user.create({ data: { email: "Kupac2@Example.com" } }),
        "User_email_lowercase_check",
      );
    });

    it("banned words are lower-case, e-mail log status is SENT/FAILED, stock deltas are non-zero", async () => {
      await expectViolation(
        db.bannedWord.create({ data: { word: "Gucci" } }),
        "BannedWord_word_check",
      );
      await expectViolation(
        db.emailLog.create({
          data: { to: "a@b.ba", templateKey: "order.created", subject: "S", status: "QUEUED" },
        }),
        "EmailLog_status_check",
      );
      const { variant } = await createVariantFixture(db, { stock: 1 });
      await expectViolation(
        db.stockMovement.create({
          data: { variantId: variant.id, delta: 0, reason: "MANUAL_ADJUSTMENT" },
        }),
        "StockMovement_delta_check",
      );
    });

    it("VarChar columns reject values longer than the limit", async () => {
      const { category, system } = await createVariantFixture(db, { stock: 1 });
      const product = (name: string, slug: string) =>
        db.product.create({
          data: { name, slug, categoryId: category.id, sizeSystemId: system.id, basePrice: 1000 },
        });
      await expect(product("a".repeat(LIMITS.PRODUCT_NAME_MAX), "ok-name")).resolves.toBeDefined();
      await expect(product("a".repeat(LIMITS.PRODUCT_NAME_MAX + 1), "long-name")).rejects.toThrow();
      expect(await db.product.count({ where: { slug: "long-name" } })).toBe(0);
    });

    it("SKU and slugs are unique", async () => {
      const { variant, product, color, size } = await createVariantFixture(db, { stock: 1 });
      const other = await createVariantFixture(db, { stock: 1 });
      await expect(
        db.variant.create({
          data: {
            productId: other.product.id,
            colorId: color.id,
            sizeId: size.id,
            sku: variant.sku,
          },
        }),
      ).rejects.toThrow();
      await expect(
        db.product.update({ where: { id: other.product.id }, data: { slug: product.slug } }),
      ).rejects.toThrow();
    });
  });

  it("keeps Product.searchVector in sync for full-text search", async () => {
    const { product } = await createVariantFixture(db, { stock: 1 });
    await db.product.update({
      where: { id: product.id },
      data: { name: "Pleteni džemper", description: "Topli džemper od mekane pređe" },
    });
    const hits = await db.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Product" WHERE "searchVector" @@ plainto_tsquery('simple', 'džemper pređe')`;
    expect(hits.map((h) => h.id)).toEqual([product.id]);
  });
});
