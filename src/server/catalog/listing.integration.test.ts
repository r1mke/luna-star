/**
 * listProducts against a real PostgreSQL: category with descendants, sale,
 * size/color filters and sorting by the discounted price.
 * `next/cache` is stubbed: outside Next.js the cached loaders run uncached.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { isDatabaseReachable, truncateAll } from "../testing/db-helpers";

vi.mock("next/cache", () => ({ cacheTag: () => {}, cacheLife: () => {} }));

const reachable = await isDatabaseReachable();

describe.skipIf(!reachable)("listProducts", () => {
  let db: typeof import("../db").db;
  let listProducts: typeof import("./listing").listProducts;
  let getProductCards: typeof import("./listing").getProductCards;
  const NOW = new Date("2026-12-22T10:00:00Z"); // Tuesday

  beforeAll(async () => {
    ({ db } = await import("../db"));
    ({ listProducts, getProductCards } = await import("./listing"));
    await truncateAll(db);

    const system = await db.sizeSystem.create({
      data: {
        name: "Odjeća",
        sizes: { create: ["S", "M", "L"].map((label, position) => ({ label, position })) },
      },
      include: { sizes: true },
    });
    const size = (label: string) => system.sizes.find((s) => s.label === label)!.id;
    const zene = await db.category.create({ data: { name: "Žene", slug: "zene" } });
    const dukserice = await db.category.create({
      data: { name: "Dukserice", slug: "zene-dukserice", parentId: zene.id },
    });
    const haljine = await db.category.create({
      data: { name: "Haljine", slug: "zene-haljine", parentId: zene.id },
    });
    await db.category.create({ data: { name: "Skriveno", slug: "skriveno", isVisible: false } });
    const muskarci = await db.category.create({ data: { name: "Muškarci", slug: "muskarci" } });
    const crna = await db.color.create({ data: { name: "Crna", hex: "#2A2A2C" } });
    const puder = await db.color.create({ data: { name: "Puder roza", hex: "#D9AFA6" } });

    let n = 0;
    const product = async (
      slug: string,
      categoryId: string,
      basePrice: number,
      variants: { color: string; size: string; stock: number }[],
      extra: { status?: "PUBLISHED" | "DRAFT"; isNew?: boolean } = {},
    ) => {
      const colorIds = [...new Set(variants.map((v) => v.color))];
      return db.product.create({
        data: {
          slug,
          name: slug,
          categoryId,
          sizeSystemId: system.id,
          basePrice,
          status: extra.status ?? "PUBLISHED",
          isNew: extra.isNew ?? false,
          publishedAt: new Date(Date.UTC(2026, 11, 1 + n++)),
          colors: { create: colorIds.map((colorId, position) => ({ colorId, position })) },
          variants: {
            create: variants.map((v) => ({
              colorId: v.color,
              sizeId: size(v.size),
              stock: v.stock,
              sku: `${slug}-${v.color}-${v.size}`.slice(0, 40),
            })),
          },
        },
      });
    };

    // Dukserica 50 KM, −30% on Tuesdays (category discount on "zene" → applies to children).
    await product("dukserica", dukserice.id, 5000, [
      { color: crna.id, size: "M", stock: 2 },
      { color: puder.id, size: "S", stock: 0 },
    ]);
    await product("haljina", haljine.id, 4000, [{ color: puder.id, size: "S", stock: 5 }], {
      isNew: true,
    });
    await product("zene-root", zene.id, 6000, [{ color: crna.id, size: "L", stock: 1 }]);
    await product("draft", haljine.id, 1000, [{ color: crna.id, size: "M", stock: 9 }], {
      status: "DRAFT",
    });
    await product("muska", muskarci.id, 3000, [{ color: crna.id, size: "M", stock: 4 }]);

    await db.discount.create({
      data: {
        label: "Utorkom",
        kind: "WEEKLY",
        valueType: "PERCENT",
        value: 30,
        scope: "CATEGORIES",
        weekdays: [2],
        categories: { create: { categoryId: zene.id } },
      },
    });
  });

  afterAll(async () => {
    await truncateAll(db);
  });

  const slugs = (r: { items: { slug: string }[] } | null) => r?.items.map((i) => i.slug);

  it("lists a category with all descendants, published only", async () => {
    const result = await listProducts({ categorySlug: "zene", now: NOW });
    expect(slugs(result)?.sort()).toEqual(["dukserica", "haljina", "zene-root"]);
    expect(result?.facets.sizes.map((s) => s.label)).toEqual(["S", "M", "L"]);
    expect(result?.facets.colors.map((c) => c.slug).sort()).toEqual(["crna", "puder-roza"]);
  });

  it("returns null for unknown or hidden categories", async () => {
    expect(await listProducts({ categorySlug: "nema", now: NOW })).toBeNull();
    expect(await listProducts({ categorySlug: "skriveno", now: NOW })).toBeNull();
  });

  it("sorts by the discounted price (Tuesday −30%)", async () => {
    const tue = await listProducts({ categorySlug: "zene", sort: "cijena-rastuce", now: NOW });
    // dukserica 35,00 · haljina 28,00 · zene-root 42,00
    expect(slugs(tue)).toEqual(["haljina", "dukserica", "zene-root"]);
    expect(tue?.items[1]?.price).toMatchObject({ price: 5000, finalPrice: 3500 });

    const monday = new Date("2026-12-21T10:00:00Z");
    const mon = await listProducts({ categorySlug: "zene", sort: "cijena-rastuce", now: monday });
    expect(slugs(mon)).toEqual(["haljina", "dukserica", "zene-root"]);
    expect(mon?.items[1]?.price.finalPrice).toBe(5000);
    const desc = await listProducts({
      categorySlug: "zene",
      sort: "cijena-opadajuce",
      now: monday,
    });
    expect(slugs(desc)).toEqual(["zene-root", "dukserica", "haljina"]);
  });

  it("the discount changes the order against an undiscounted product", async () => {
    const monday = new Date("2026-12-21T10:00:00Z");
    // muska 30,00 has no discount; haljina 40,00 → 28,00 on Tuesday.
    expect(slugs(await listProducts({ sort: "cijena-rastuce", now: NOW }))).toEqual([
      "haljina",
      "muska",
      "dukserica",
      "zene-root",
    ]);
    expect(slugs(await listProducts({ sort: "cijena-rastuce", now: monday }))).toEqual([
      "muska",
      "haljina",
      "dukserica",
      "zene-root",
    ]);
  });

  it("filters by effective price range", async () => {
    const r = await listProducts({ categorySlug: "zene", priceMax: 3500, now: NOW });
    expect(slugs(r)?.sort()).toEqual(["dukserica", "haljina"]);
  });

  it("onSale keeps only products discounted right now", async () => {
    expect(slugs(await listProducts({ onSale: true, now: NOW }))?.sort()).toEqual([
      "dukserica",
      "haljina",
      "zene-root",
    ]);
    const monday = new Date("2026-12-21T10:00:00Z");
    expect(slugs(await listProducts({ onSale: true, now: monday }))).toEqual([]);
  });

  it("filters by size and color with stock", async () => {
    expect(slugs(await listProducts({ categorySlug: "zene", sizes: ["S"], now: NOW }))).toEqual([
      "haljina",
    ]);
    expect(
      slugs(await listProducts({ categorySlug: "zene", colors: ["crna"], now: NOW }))?.sort(),
    ).toEqual(["dukserica", "zene-root"]);
    expect(
      slugs(
        await listProducts({
          categorySlug: "zene",
          sizes: ["M"],
          colors: ["puder-roza"],
          now: NOW,
        }),
      ),
    ).toEqual([]);
    expect(slugs(await listProducts({ colors: ["nepostojeca"], now: NOW }))).toEqual([]);
  });

  it("isNew and homepage grid sources", async () => {
    expect(slugs(await listProducts({ isNew: true, now: NOW }))).toEqual(["haljina"]);
    const sale = await getProductCards({ source: "sale", limit: 2 }, NOW);
    expect(sale).toHaveLength(2);
    const manual = await getProductCards({ source: "manual", productIds: [], limit: 4 }, NOW);
    expect(manual).toEqual([]);
  });

  it("search matches: rank order, filters, category and drafts", async () => {
    const ids = Object.fromEntries(
      (await db.product.findMany({ select: { id: true, slug: true } })).map((p) => [p.slug, p.id]),
    );
    const ranked = ["muska", "haljina", "draft", "dukserica"].map((s) => ids[s]!);
    const relevant = await listProducts({ productIds: ranked, sort: "relevantno", now: NOW });
    expect(slugs(relevant)).toEqual(["muska", "haljina", "dukserica"]);
    expect(relevant?.total).toBe(3);

    // Same matches in another order share the cache entry but keep their own rank.
    const reversed = await listProducts({
      productIds: [...ranked].reverse(),
      sort: "relevantno",
      now: NOW,
    });
    expect(slugs(reversed)).toEqual(["dukserica", "haljina", "muska"]);

    expect(
      slugs(
        await listProducts({
          productIds: ranked,
          categorySlug: "zene",
          sort: "relevantno",
          now: NOW,
        }),
      ),
    ).toEqual(["haljina", "dukserica"]);
    expect(
      slugs(
        await listProducts({
          productIds: ranked,
          colors: ["crna"],
          sort: "cijena-rastuce",
          now: NOW,
        }),
      ),
    ).toEqual(["muska", "dukserica"]);
    expect(slugs(await listProducts({ productIds: [], now: NOW }))).toEqual([]);
  });
});
