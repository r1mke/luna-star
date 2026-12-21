import { randomBytes, randomUUID } from "node:crypto";
import { crc32, deflateSync } from "node:zlib";

import { expect, type Locator, type Page } from "@playwright/test";

import { withDb } from "./auth";

/** Helpers of the admin catalog specs. Every record they create has a unique name. */

const names: string[] = [];
export function uniqueName(prefix: string): string {
  const name = `${prefix} ${randomBytes(4).toString("hex")}`;
  names.push(name);
  return name;
}

/**
 * Safety net for failed tests (a passing test cleans up through the admin):
 * nothing with a name from this worker may stay visible in the shop.
 */
export async function removeLeftovers(): Promise<void> {
  await withDb(async (db) => {
    const args = [names];
    await db.query(`DELETE FROM "HomepageSection" WHERE title = ANY($1)`, args);
    await db.query(`DELETE FROM "Discount" WHERE label = ANY($1)`, args);
    await db.query(`DELETE FROM "Bundle" WHERE name = ANY($1)`, args);
    await db.query(`UPDATE "Product" SET status = 'ARCHIVED' WHERE name = ANY($1)`, args);
  });
}

/** A real single-colour PNG, so the server's file checks and next/image accept it. */
export function pngFile(name = "foto.png", width = 80, height = 100) {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, 0x60)]);
  const buffer = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.concat(Array.from({ length: height }, () => row)))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return { name, mimeType: "image/png", buffer };
}

/**
 * Published product (category "torbe", one size, little stock) outside every
 * seeded discount. An old publication date keeps it away from "Novo".
 */
export async function createProductInDb(name: string, basePrice: number) {
  const id = randomUUID();
  const variantId = randomUUID();
  const slug = `e2e-${id}`;
  await withDb(async (db) => {
    await db.query(
      `INSERT INTO "Product" (id, name, slug, "categoryId", "sizeSystemId", "basePrice", status, "publishedAt", "createdAt", "updatedAt")
       SELECT $1, $2, $3, c.id, c."sizeSystemId", $4, 'PUBLISHED', '2020-01-01', '2020-01-01', now()
       FROM "Category" c WHERE c.slug = 'torbe'`,
      [id, name, slug, basePrice],
    );
    await db.query(
      `INSERT INTO "ProductColor" ("productId", "colorId", position)
       SELECT $1, id, 0 FROM "Color" WHERE name = 'Crna'`,
      [id],
    );
    await db.query(
      `INSERT INTO "Variant" (id, "productId", "colorId", "sizeId", sku, stock, "updatedAt")
       SELECT $2, p.id, pc."colorId", s.id, $3, 1, now()
       FROM "Product" p
       JOIN "ProductColor" pc ON pc."productId" = p.id
       JOIN "Size" s ON s."systemId" = p."sizeSystemId"
       WHERE p.id = $1`,
      [id, variantId, `E2E-${randomBytes(6).toString("hex")}`],
    );
  });
  return { id, slug, name, variantId };
}

/** Deletes through the admin, so the shop's cached lists forget the product too. */
export async function deleteProduct(page: Page, id: string) {
  await page.goto(`/admin/proizvodi/${id}`);
  await page.getByRole("button", { name: "Obriši", exact: true }).click();
  await page.waitForURL(/\/admin\/proizvodi$/);
}

export async function acceptDialogs(page: Page) {
  page.on("dialog", (dialog) => void dialog.accept());
}

/** Result message of the last admin action. */
export async function expectNotice(page: Page, text: string | RegExp) {
  await expect(
    page.getByRole("status").or(page.getByRole("alert")).filter({ hasText: text }).first(),
  ).toBeVisible();
}

export async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, `${page.url()} must not scroll horizontally`).toBeLessThanOrEqual(0);
}

/** List row (li) that contains the given text. */
export const rowWith = (page: Page, text: string): Locator =>
  page.getByRole("listitem").filter({ hasText: text }).filter({ visible: true });
