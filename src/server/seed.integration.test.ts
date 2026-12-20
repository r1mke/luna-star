/**
 * The seed must be idempotent and must never overwrite data edited in the admin.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LIMITS } from "@/shared/limits";

import { isDatabaseReachable, truncateAll } from "./testing/db-helpers";

const reachable = await isDatabaseReachable();

describe.skipIf(!reachable)("prisma seed", () => {
  let db: typeof import("./db").db;
  let runSeed: () => Promise<void>;

  const snapshot = async () => ({
    cities: await db.city.count(),
    categories: await db.category.count(),
    products: await db.product.count(),
    variants: await db.variant.count(),
    images: await db.productImage.count(),
    movements: await db.stockMovement.count(),
    discounts: await db.discount.count(),
    sections: await db.homepageSection.count(),
    templates: await db.emailTemplate.count(),
  });

  beforeAll(async () => {
    ({ db } = await import("./db"));
    const { seedBase } = await import("../../prisma/seed/base");
    const { seedCatalog } = await import("../../prisma/seed/catalog");
    const { seedHomepage } = await import("../../prisma/seed/homepage");
    runSeed = async () => {
      await seedBase(db);
      await seedCatalog(db, process.cwd());
      await seedHomepage(db);
    };
    await truncateAll(db);
  });

  afterAll(async () => {
    await truncateAll(db);
  });

  it("creates the base data and the 11-product test catalog", async () => {
    await runSeed();
    const counts = await snapshot();
    expect(counts.products).toBe(11);
    expect(counts.images).toBe(37);
    expect(counts.cities).toBeGreaterThanOrEqual(130);
    expect(counts.discounts).toBe(3);
    expect(await db.city.findMany({ where: { zone: "KAKANJ" } })).toEqual([
      expect.objectContaining({ name: "Kakanj", postalCode: "72240" }),
    ]);
    expect(await db.category.findUnique({ where: { slug: "zene-donji-ves" } })).toMatchObject({
      exchangeable: false,
    });
    const promo = await db.homepageSection.findFirst({ where: { type: "PROMO_BANNER" } });
    expect(promo?.discountId).not.toBeNull();
  });

  it("stock is within limits, with sold-out and last-pieces variants", async () => {
    const variants = await db.variant.findMany({ select: { stock: true } });
    expect(variants.every((v) => v.stock >= 0 && v.stock <= LIMITS.STOCK_MAX)).toBe(true);
    expect(variants.some((v) => v.stock === 0)).toBe(true);
    expect(variants.some((v) => v.stock === 1 || v.stock === 2)).toBe(true);
  });

  it("the bundle is cheaper than its products bought separately", async () => {
    const bundle = await db.bundle.findUniqueOrThrow({
      where: { slug: "kompletiraj-izgled" },
      include: { items: { include: { product: true } } },
    });
    const separately = bundle.items.reduce((sum, i) => sum + i.product.basePrice * i.quantity, 0);
    expect(bundle.price).toBeLessThan(separately);
  });

  it("re-running changes nothing and keeps admin edits", async () => {
    await db.setting.update({ where: { key: "shipping.bih_fee" }, data: { value: "1200" } });
    await db.product.update({ where: { slug: "pleteni-dzemper" }, data: { basePrice: 3990 } });
    await db.variant.update({ where: { sku: "ZDUK-PUD-M" }, data: { stock: 42 } });
    const before = await snapshot();

    await runSeed();

    expect(await snapshot()).toEqual(before);
    expect((await db.setting.findUnique({ where: { key: "shipping.bih_fee" } }))?.value).toBe(
      "1200",
    );
    expect((await db.product.findUnique({ where: { slug: "pleteni-dzemper" } }))?.basePrice).toBe(
      3990,
    );
    expect((await db.variant.findUnique({ where: { sku: "ZDUK-PUD-M" } }))?.stock).toBe(42);
  });
});
