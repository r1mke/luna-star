import { describe, expect, it } from "vitest";

import type { Discount } from "@/domain";

import {
  buildFacets,
  buildListingPage,
  priceRows,
  toProductCard,
  type ListingRow,
} from "./listing-core";

const TUESDAY = new Date("2026-12-22T10:00:00Z");
const MONDAY = new Date("2026-12-21T10:00:00Z");

function row(id: string, overrides: Partial<ListingRow> = {}): ListingRow {
  return {
    id,
    slug: `slug-${id}`,
    name: `Artikal ${id}`,
    categoryId: "dukserice",
    basePrice: 5000,
    isNew: false,
    isFeatured: false,
    publishedAt: new Date("2026-12-01T00:00:00Z"),
    createdAt: new Date("2026-12-01T00:00:00Z"),
    colors: [
      { id: "crna", name: "Crna", hex: "#2A2A2C" },
      { id: "puder", name: "Puder roza", hex: "#D9AFA6" },
    ],
    images: [
      { url: `/${id}/puder.jpg`, alt: "", width: 800, height: 1000, colorId: "puder" },
      { url: `/${id}/crna.jpg`, alt: "crna", width: 800, height: 1000, colorId: "crna" },
    ],
    variants: [
      { colorId: "crna", stock: 3, size: "M", sizeOrder: 1 },
      { colorId: "crna", stock: 0, size: "XL", sizeOrder: 3 },
      { colorId: "puder", stock: 2, size: "S", sizeOrder: 0 },
    ],
    ...overrides,
  };
}

const tuesday30: Discount = {
  id: "d1",
  label: "Akcija utorkom",
  kind: "WEEKLY",
  valueType: "PERCENT",
  value: 30,
  scope: "CATEGORIES",
  categoryIds: ["zene"],
  productIds: [],
  startsAt: null,
  endsAt: null,
  weekdays: [2],
  active: true,
};

const ctx = {
  discounts: [tuesday30],
  ancestors: { dukserice: ["dukserice", "zene"], majice: ["majice"] },
};

const options = {
  onSale: false,
  priceMin: null,
  priceMax: null,
  sort: "cijena-rastuce" as const,
  page: 1,
  pageSize: 24,
  stockLowThreshold: 3,
};

describe("priceRows", () => {
  it("applies a category discount through ancestors only on its weekday", () => {
    const [priced] = priceRows([row("a")], ctx, TUESDAY);
    expect(priced!.price).toMatchObject({ price: 5000, finalPrice: 3500, percentOff: 30 });
    expect(priceRows([row("a")], ctx, MONDAY)[0]!.price.finalPrice).toBe(5000);
  });
});

describe("buildListingPage", () => {
  // a: 50,00 → 35,00 on Tuesday; b: 40,00 (not discounted)
  const rows = [row("a"), row("b", { basePrice: 4000, categoryId: "majice" })];

  it("sorts by the EFFECTIVE price", () => {
    const tue = buildListingPage(priceRows(rows, ctx, TUESDAY), options);
    expect(tue.items.map((i) => i.id)).toEqual(["a", "b"]);
    const mon = buildListingPage(priceRows(rows, ctx, MONDAY), options);
    expect(mon.items.map((i) => i.id)).toEqual(["b", "a"]);
  });

  it("filters price range and sale on the effective price", () => {
    const priced = priceRows(rows, ctx, TUESDAY);
    expect(buildListingPage(priced, { ...options, priceMax: 3600 }).items.map((i) => i.id)).toEqual(
      ["a"],
    );
    expect(buildListingPage(priced, { ...options, onSale: true }).items.map((i) => i.id)).toEqual([
      "a",
    ]);
  });

  it("paginates", () => {
    const many = Array.from({ length: 30 }, (_, i) => row(`p${i}`));
    const page = buildListingPage(priceRows(many, ctx, MONDAY), { ...options, page: 2 });
    expect(page).toMatchObject({ page: 2, pageCount: 2, total: 30 });
    expect(page.items).toHaveLength(6);
  });
});

describe("toProductCard", () => {
  it("uses a second photo of the same color as the hover image", () => {
    const base = row("a");
    const firstColor = base.colors[0]!.id;
    const withBack = {
      ...base,
      images: [
        ...base.images,
        { ...base.images[0]!, url: "/a/crna-ledja.jpg", colorId: firstColor },
      ],
    };
    const card = toProductCard(priceRows([withBack], ctx, MONDAY)[0]!, 3);
    expect(card.hoverImage?.url).toBe("/a/crna-ledja.jpg");
  });

  it("uses the first color's image, no hover image from another color, swatches and size range", () => {
    const card = toProductCard(priceRows([row("a")], ctx, MONDAY)[0]!, 3);
    expect(card.image?.url).toBe("/a/crna.jpg");
    // The only other photo is a different color, so hovering must not swap to it.
    expect(card.hoverImage).toBeNull();
    expect(card.colors).toHaveLength(2);
    expect(card.moreColors).toBe(0);
    expect(card.sizeRange).toBe("S–M");
    expect(card.stock).toBeNull(); // total 5 > threshold 3
  });

  it("caps swatches at 5 and sets stock badges", () => {
    const colors = Array.from({ length: 7 }, (_, i) => ({
      id: `c${i}`,
      name: `Boja ${i}`,
      hex: "#000000",
    }));
    const low = toProductCard(
      priceRows(
        [row("a", { colors, variants: [{ colorId: "c0", stock: 2, size: "UNI", sizeOrder: 0 }] })],
        ctx,
        MONDAY,
      )[0]!,
      3,
    );
    expect(low.colors).toHaveLength(5);
    expect(low.moreColors).toBe(2);
    expect(low.stock).toBe("LAST_PIECES");
    expect(low.sizeRange).toBe("");
    const out = toProductCard(
      priceRows([row("b", { variants: [], images: [] })], ctx, MONDAY)[0]!,
      3,
    );
    expect(out.stock).toBe("OUT_OF_STOCK");
    expect(out.image).toBeNull();
  });
});

describe("buildFacets", () => {
  it("collects in-stock sizes in size order, colors and the effective price range", () => {
    const rows = [row("a"), row("b", { basePrice: 2000, categoryId: "majice" })];
    const facets = buildFacets(priceRows(rows, ctx, TUESDAY));
    expect(facets.sizes).toEqual([
      { label: "S", count: 2 },
      { label: "M", count: 2 },
    ]);
    expect(facets.colors.map((c) => c.slug)).toEqual(["crna", "puder-roza"]);
    expect(facets.price).toEqual({ min: 2000, max: 3500 });
    expect(buildFacets([]).price).toBeNull();
  });
});
