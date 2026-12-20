/**
 * Product page loader and search against a real PostgreSQL (search uses raw
 * SQL, so it must be tested on the database).
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { searchTokens } from "@/domain/search-text";
import { isDatabaseReachable, truncateAll } from "@/server/testing/db-helpers";

const reachable = await isDatabaseReachable();

describe.skipIf(!reachable)("server/catalog", () => {
  let db: typeof import("@/server/db").db;
  let product: typeof import("./product");
  let search: typeof import("./search");
  let view: typeof import("./product-view");
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    ({ db } = await import("@/server/db"));
    product = await import("./product");
    search = await import("./search");
    view = await import("./product-view");
    await truncateAll(db);

    const system = await db.sizeSystem.create({
      data: {
        name: "Odjeća S–XXL",
        sizes: {
          create: [
            { label: "S", position: 0 },
            { label: "M", position: 1 },
            { label: "L", position: 2 },
          ],
        },
      },
      include: { sizes: true },
    });
    const size = Object.fromEntries(system.sizes.map((s) => [s.label, s.id]));
    const zene = await db.category.create({ data: { name: "Žene", slug: "zene" } });
    const dzemperi = await db.category.create({
      data: { name: "Dukserice i džemperi", slug: "zene-dukserice-i-dzemperi", parentId: zene.id },
    });
    const [roza, bijela] = await Promise.all([
      db.color.create({ data: { name: "Puder roza", hex: "#D9AFA6", position: 1 } }),
      db.color.create({ data: { name: "Bijela", hex: "#FFFFFF", position: 0 } }),
    ]);

    const create = (
      slug: string,
      name: string,
      description: string,
      status: "PUBLISHED" | "DRAFT" = "PUBLISHED",
    ) =>
      db.product.create({
        data: {
          slug,
          name,
          description,
          categoryId: dzemperi.id,
          sizeSystemId: system.id,
          basePrice: 4490,
          status,
          publishedAt: new Date(),
        },
      });

    const dzemper = await create("pleteni-dzemper", "Pleteni džemper", "Mekani pleteni komad.");
    const dukserica = await create(
      "dukserica-s-kapuljacom",
      "Dukserica s kapuljačom",
      "Topla dukserica, čokoladno smeđa.",
    );
    await create("tajni-dzemper", "Tajni džemper", "Još nije objavljen.", "DRAFT");
    ids.dzemper = dzemper.id;
    ids.dukserica = dukserica.id;

    // Colors: roza first by product position, even though bijela has the lower global position.
    await db.productColor.createMany({
      data: [
        { productId: dzemper.id, colorId: roza.id, position: 0 },
        { productId: dzemper.id, colorId: bijela.id, position: 1 },
        { productId: dukserica.id, colorId: bijela.id, position: 0 },
      ],
    });
    await db.productImage.createMany({
      data: [
        {
          productId: dzemper.id,
          colorId: bijela.id,
          url: "/b.jpg",
          width: 800,
          height: 1000,
          position: 0,
        },
        {
          productId: dzemper.id,
          colorId: roza.id,
          url: "/r1.jpg",
          width: 800,
          height: 1000,
          position: 0,
        },
        {
          productId: dzemper.id,
          colorId: roza.id,
          url: "/r2.jpg",
          width: 800,
          height: 1000,
          position: 1,
        },
        {
          productId: dzemper.id,
          colorId: null,
          url: "/detalj.jpg",
          width: 800,
          height: 1000,
          position: 2,
        },
        {
          productId: dukserica.id,
          colorId: bijela.id,
          url: "/d.jpg",
          width: 800,
          height: 1000,
          position: 0,
        },
      ],
    });
    await db.variant.createMany({
      data: [
        { productId: dzemper.id, colorId: roza.id, sizeId: size.M, sku: "T-ROZ-M", stock: 2 },
        { productId: dzemper.id, colorId: roza.id, sizeId: size.S, sku: "T-ROZ-S", stock: 0 },
        {
          productId: dzemper.id,
          colorId: bijela.id,
          sizeId: size.L,
          sku: "T-BIJ-L",
          stock: 7,
          priceOverride: 4990,
        },
        { productId: dukserica.id, colorId: bijela.id, sizeId: size.M, sku: "T-DUK-M", stock: 4 },
      ],
    });
  });

  afterAll(async () => {
    await truncateAll(db);
  });

  describe("product page loader", () => {
    it("loads colors in product order with their images, variants and breadcrumb", async () => {
      const row = await product.loadProductRow("pleteni-dzemper");
      expect(row).not.toBeNull();
      const categories = await product.loadCategoryNodes();
      const v = view.buildProductView(
        row!,
        categories,
        { discounts: [], bundles: [], ancestors: {} },
        { stockLowThreshold: 3 },
        new Date(),
      );

      expect(v.colors.map((c) => [c.slug, c.images.map((i) => i.url)])).toEqual([
        ["puder-roza", ["/r1.jpg", "/r2.jpg", "/detalj.jpg"]],
        ["bijela", ["/b.jpg", "/detalj.jpg"]],
      ]);
      expect(v.variants.map((x) => [x.sku, x.sizeLabel, x.stock, x.price])).toEqual([
        ["T-ROZ-S", "S", 0, 4490],
        ["T-ROZ-M", "M", 2, 4490],
        ["T-BIJ-L", "L", 7, 4990],
      ]);
      expect(v.breadcrumb.map((b) => b.name)).toEqual(["Žene", "Dukserice i džemperi"]);
      expect(v.sizeSystemName).toBe("Odjeća S–XXL");
    });

    it("returns null for DRAFT and unknown products", async () => {
      expect(await product.loadProductRow("tajni-dzemper")).toBeNull();
      expect(await product.loadProductRow("ne-postoji")).toBeNull();
    });

    it("related products: same category, published, in stock, excluding the product itself", async () => {
      const rows = await product.loadRelatedRows(
        (await product.loadProductRow("pleteni-dzemper"))!.categoryId,
        ids.dzemper,
      );
      expect(rows.map((r) => r.slug)).toEqual(["dukserica-s-kapuljacom"]);
    });
  });

  describe("search", () => {
    const find = async (q: string) => {
      const found = await search.searchProductIds(searchTokens(q), 20);
      const rows = await search.loadSearchRows(found);
      return rows.map((r) => r.slug);
    };

    it("is diacritics-insensitive", async () => {
      expect(await find("dzemper")).toEqual(["pleteni-dzemper"]);
      expect(await find("DŽEMPER")).toEqual(["pleteni-dzemper"]);
      expect(await find("kapuljacom")).toEqual(["dukserica-s-kapuljacom"]);
      // Description match (weight B): "čokoladno" typed without diacritics.
      expect(await find("cokoladno")).toEqual(["dukserica-s-kapuljacom"]);
    });

    it("matches prefixes for suggestions", async () => {
      expect(await find("dukse")).toEqual(["dukserica-s-kapuljacom"]);
      expect(await find("plet dzem")).toEqual(["pleteni-dzemper"]);
    });

    it("falls back to a substring match on the name", async () => {
      expect(await find("emper")).toEqual(["pleteni-dzemper"]);
    });

    it("never returns DRAFT products", async () => {
      expect(await find("tajni")).toEqual([]);
      expect(await find("dzemper")).not.toContain("tajni-dzemper");
    });

    it("treats SQL- and tsquery-like input as plain text", async () => {
      for (const q of [
        `'; DROP TABLE "Product"; --`,
        "dzemper' OR '1'='1",
        "a | b & !c <-> d:*",
        "%",
        "_",
        "\\",
      ]) {
        await expect(find(q)).resolves.toBeInstanceOf(Array);
      }
      expect(await find("%")).toEqual([]);
      expect(await db.product.count()).toBe(3);
    });

    it("ranks name matches above description-only matches", async () => {
      await db.product.update({
        where: { id: ids.dukserica },
        data: { description: "Topla dukserica, nosi se uz džemper." },
      });
      expect(await find("dzemper")).toEqual(["pleteni-dzemper", "dukserica-s-kapuljacom"]);
    });
  });
});
