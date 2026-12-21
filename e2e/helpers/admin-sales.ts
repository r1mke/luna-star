import { randomBytes, randomUUID } from "node:crypto";

import { expect, type Page } from "@playwright/test";

import { withDb } from "./auth";

/** Own product (draft, so the shop never shows it) with sizes S and M, one color. */
export type TestProduct = { id: string; name: string; variantS: string; variantM: string };

export async function createProduct(stockS: number, stockM: number): Promise<TestProduct> {
  const key = randomBytes(4).toString("hex");
  const product = {
    id: randomUUID(),
    name: `E2E majica ${key}`,
    variantS: randomUUID(),
    variantM: randomUUID(),
  };
  await withDb(async (db) => {
    const { rows } = await db.query<{ system: string; category: string; color: string }>(`
      SELECT (SELECT id FROM "SizeSystem" WHERE name LIKE 'Odjeća%') AS system,
             (SELECT id FROM "Category" WHERE slug = 'zene-majice-i-topovi') AS category,
             (SELECT id FROM "Color" ORDER BY position, id LIMIT 1) AS color`);
    const base = rows[0]!;
    await db.query(
      `INSERT INTO "Product" (id, name, slug, "categoryId", "sizeSystemId", "basePrice", status, "updatedAt")
       VALUES ($1, $2, $3, $4, $5, 3000, 'DRAFT', now())`,
      [product.id, product.name, `e2e-majica-${key}`, base.category, base.system],
    );
    for (const [id, size, stock] of [
      [product.variantS, "S", stockS],
      [product.variantM, "M", stockM],
    ] as const) {
      await db.query(
        `INSERT INTO "Variant" (id, "productId", "colorId", "sizeId", sku, stock, "updatedAt")
         SELECT $1, $2, $3, s.id, $4, $5, now() FROM "Size" s
         WHERE s."systemId" = $6 AND s.label = $7`,
        [id, product.id, base.color, `E2E-${key}-${size}`, stock, base.system, size],
      );
    }
  });
  return product;
}

export type TestOrder = { id: string; number: string; itemId: string; email: string };

/** Order of `quantity` × size S at 25 KM (regular 30 KM) + 10 KM shipping, as placed by a guest. */
export async function createOrder(
  product: TestProduct,
  {
    quantity = 2,
    status = "NEW",
    userId = null,
  }: { quantity?: number; status?: "NEW" | "DELIVERED"; userId?: string | null } = {},
): Promise<TestOrder> {
  const [id, itemId] = [randomUUID(), randomUUID()];
  const email = `kupac-${randomBytes(5).toString("hex")}@example.com`;
  const number = await withDb(async (db) => {
    const { rows } = await db.query<{ number: string }>(
      `INSERT INTO "Order" (id, number, "userId", status, "fullName", email, phone, street, "cityName",
         "postalCode", zone, "customerNote", subtotal, "discountTotal", "shippingFee", total, "deliveredAt", "updatedAt")
       VALUES ($1, 'MS-' || lpad(nextval('order_number_seq')::text, 6, '0'), $2, $3::"OrderStatus",
         'Šejla Čaušević', $4, '+38762123456', 'Titova 1', 'Sarajevo', '71000', 'BIH', 'Zvati poslije 17 h',
         $5, $6, 1000, $5::int - $6::int + 1000, CASE WHEN $3 = 'DELIVERED' THEN now() END, now())
       RETURNING number`,
      [id, userId, status, email, quantity * 3000, quantity * 500],
    );
    await db.query(
      `INSERT INTO "OrderItem" (id, "orderId", "variantId", "productId", "productName", "colorName",
         "sizeLabel", sku, "unitPrice", "finalUnitPrice", "discountLabel", quantity)
       VALUES ($1, $2, $3, $4, $5, 'Crna', 'S', 'E2E-S', 3000, 2500, 'Akcija', $6)`,
      [itemId, id, product.variantS, product.id, product.name, quantity],
    );
    return rows[0]!.number;
  });
  return { id, number, itemId, email };
}

/** Pending request for one piece of the order (EXCHANGE: S → M). Returns its id. */
export async function createRequest(
  order: TestOrder,
  product: TestProduct,
  type: "EXCHANGE" | "RETURN",
): Promise<string> {
  const id = randomUUID();
  await withDb(async (db) => {
    await db.query(
      `INSERT INTO "ExchangeRequest" (id, "orderId", type, reason, "customerNote", "updatedAt")
       VALUES ($1, $2, $3::"ExchangeType", 'WRONG_SIZE', 'Treba mi veća', now())`,
      [id, order.id, type],
    );
    await db.query(
      `INSERT INTO "ExchangeRequestItem" (id, "requestId", "orderItemId", quantity, "newVariantId")
       VALUES ($1, $2, $3, 1, $4)`,
      [randomUUID(), id, order.itemId, type === "EXCHANGE" ? product.variantM : null],
    );
  });
  return id;
}

export const stockOf = (variantId: string) =>
  withDb(async (db) => {
    const { rows } = await db.query<{ stock: number }>(
      `SELECT stock FROM "Variant" WHERE id = $1`,
      [variantId],
    );
    return rows[0]!.stock;
  });

export const orderStatusOf = (orderId: string) =>
  withDb(async (db) => {
    const { rows } = await db.query<{ status: string }>(
      `SELECT status FROM "Order" WHERE id = $1`,
      [orderId],
    );
    return rows[0]!.status;
  });

/** The page itself must not scroll sideways (wide tables scroll inside their region). */
export async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `sideways scroll on ${page.url()}`).toBeLessThanOrEqual(0);
}
