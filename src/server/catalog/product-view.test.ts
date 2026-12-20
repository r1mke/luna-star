import { describe, expect, it } from "vitest";

import type { Discount } from "@/domain";

import {
  buildCardView,
  buildProductView,
  categoryTrail,
  type CategoryNode,
  type PricingInputs,
  type ProductBundleRow,
  type ProductRow,
} from "./product-view";

// Tuesday 2026-12-22 12:00 Sarajevo
const TUESDAY = new Date("2026-12-22T11:00:00Z");
const WEDNESDAY = new Date("2026-12-23T11:00:00Z");

const categories: CategoryNode[] = [
  { id: "zene", name: "Žene", slug: "zene", parentId: null },
  { id: "duk", name: "Dukserice", slug: "zene-dukserice", parentId: "zene" },
];

const tuesday: Discount = {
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

const ctx = (bundles: PricingInputs["bundles"] = []): PricingInputs => ({
  discounts: [tuesday],
  bundles,
  ancestors: { duk: ["duk", "zene"], zene: ["zene"], jak: ["jak"] },
});

const jacket = {
  id: "p2",
  slug: "traper-jakna",
  name: "Traper jakna",
  status: "PUBLISHED",
  basePrice: 6990,
  categoryId: "jak",
  images: [{ url: "/j.jpg", alt: "" }],
  variants: [
    { id: "j-s", stock: 2 },
    { id: "j-m", stock: 0 },
  ],
};

function bundle(overrides: Partial<ProductBundleRow> = {}): ProductBundleRow {
  return {
    id: "b1",
    name: "Kompletiraj izgled",
    price: 9500,
    active: true,
    startsAt: null,
    endsAt: null,
    items: [
      {
        quantity: 1,
        product: {
          id: "p1",
          slug: "dukserica",
          name: "Dukserica",
          status: "PUBLISHED",
          basePrice: 3990,
          categoryId: "duk",
          images: [{ url: "/d.jpg", alt: "" }],
          variants: [{ id: "v-r-s", stock: 3 }],
        },
      },
      { quantity: 1, product: jacket },
    ],
    ...overrides,
  };
}

function row(overrides: Partial<ProductRow> = {}): ProductRow {
  return {
    id: "p1",
    slug: "dukserica",
    name: "Dukserica",
    description: "Opis",
    composition: "100% pamuk",
    careInstructions: "30 °C",
    basePrice: 3990,
    seoTitle: null,
    seoDescription: null,
    categoryId: "duk",
    category: { id: "duk", exchangeable: true },
    sizeSystem: { name: "Odjeća S–XXL" },
    colors: [
      { color: { id: "roza", name: "Puder roza", hex: "#D9AFA6" } },
      { color: { id: "bijela", name: "Bijela", hex: "#FFFFFF" } },
    ],
    images: [
      {
        id: "i1",
        url: "/r.jpg",
        alt: "roza",
        width: 800,
        height: 1000,
        colorId: "roza",
        isVideo: false,
      },
      {
        id: "i2",
        url: "/all.jpg",
        alt: "",
        width: 800,
        height: 1000,
        colorId: null,
        isVideo: false,
      },
      {
        id: "i3",
        url: "/b.jpg",
        alt: "bijela",
        width: 800,
        height: 1000,
        colorId: "bijela",
        isVideo: false,
      },
    ],
    variants: [
      {
        id: "v-r-m",
        sku: "R-M",
        stock: 1,
        priceOverride: null,
        colorId: "roza",
        size: { label: "M", position: 1 },
      },
      {
        id: "v-r-s",
        sku: "R-S",
        stock: 5,
        priceOverride: null,
        colorId: "roza",
        size: { label: "S", position: 0 },
      },
      {
        id: "v-b-s",
        sku: "B-S",
        stock: 0,
        priceOverride: 4490,
        colorId: "bijela",
        size: { label: "S", position: 0 },
      },
    ],
    bundleItems: [],
    ...overrides,
  };
}

const settings = { stockLowThreshold: 3 };

describe("categoryTrail", () => {
  it("returns the root-first chain", () => {
    expect(categoryTrail(categories, "duk")).toEqual([
      { name: "Žene", slug: "zene" },
      { name: "Dukserice", slug: "zene-dukserice" },
    ]);
  });
  it("cuts cycles and unknown ids", () => {
    const cyclic: CategoryNode[] = [
      { id: "a", name: "A", slug: "a", parentId: "b" },
      { id: "b", name: "B", slug: "b", parentId: "a" },
    ];
    expect(categoryTrail(cyclic, "a")).toHaveLength(2);
    expect(categoryTrail(categories, "x")).toEqual([]);
  });
});

describe("buildProductView", () => {
  it("groups images per color (own + all-color images) with color slugs", () => {
    const view = buildProductView(row(), categories, ctx(), settings, WEDNESDAY);
    expect(view.colors.map((c) => [c.slug, c.images.map((i) => i.id)])).toEqual([
      ["puder-roza", ["i1", "i2"]],
      ["bijela", ["i2", "i3"]],
    ]);
    expect(view.breadcrumb.map((b) => b.slug)).toEqual(["zene", "zene-dukserice"]);
    expect(view.sizeGuide?.title).toBe("Odjeća");
  });

  it("prices variants with the domain (price override, weekly discount on Tuesday only)", () => {
    const wed = buildProductView(row(), categories, ctx(), settings, WEDNESDAY);
    expect(wed.finalPrice).toBe(3990);
    expect(wed.discountLabel).toBeNull();
    expect(wed.variants.find((v) => v.id === "v-b-s")?.price).toBe(4490);

    const tue = buildProductView(row(), categories, ctx(), settings, TUESDAY);
    expect(tue.finalPrice).toBe(2790); // 39,90 −30 % = 27,93 → 27,90
    expect(tue.percentOff).toBe(30);
    expect(tue.discountLabel).toBe("Akcija utorkom");
    expect(tue.variants.find((v) => v.id === "v-b-s")?.finalPrice).toBe(3140); // 44,90 −30 % = 31,43 → 31,40
  });

  it("sorts variants by size position and computes the stock badge", () => {
    const view = buildProductView(row(), categories, ctx(), settings, WEDNESDAY);
    expect(view.variants.map((v) => v.id).slice(0, 2)).toEqual(["v-r-s", "v-b-s"]);
    expect(view.badge).toBeNull(); // total 6 > 3
    const low = buildProductView(
      row({ variants: [row().variants[0]] }),
      categories,
      ctx(),
      settings,
      WEDNESDAY,
    );
    expect(low.badge).toBe("LAST_PIECES");
  });

  it("offers an active bundle with the package price vs the regular total", () => {
    const b = bundle();
    const domainBundle = {
      id: b.id,
      name: b.name,
      price: b.price,
      active: true,
      startsAt: null,
      endsAt: null,
      items: [
        { productId: "p1", quantity: 1 },
        { productId: "p2", quantity: 1 },
      ],
    };
    const view = buildProductView(
      row({ bundleItems: [{ bundle: b }] }),
      categories,
      ctx([domainBundle]),
      settings,
      WEDNESDAY,
    );
    expect(view.bundles).toHaveLength(1);
    expect(view.bundles[0]).toMatchObject({ price: 9500, regularTotal: 10980 });
    const items = view.bundles[0].items;
    expect(items.find((i) => i.isCurrent)?.productId).toBe("p1");
    // The jacket has two variants: the customer must pick a size there.
    expect(items.find((i) => i.productId === "p2")?.autoVariantId).toBeNull();
  });

  it("hides inactive, expired, unsellable or non-saving bundles", () => {
    const cases: ProductBundleRow[] = [
      bundle({ active: false }),
      bundle({ endsAt: new Date("2026-01-01T00:00:00Z") }),
      bundle({
        items: [bundle().items[0], { quantity: 1, product: { ...jacket, status: "DRAFT" } }],
      }),
      bundle({
        items: [
          bundle().items[0],
          { quantity: 1, product: { ...jacket, variants: [{ id: "j-s", stock: 0 }] } },
        ],
      }),
      bundle({ price: 20000 }),
    ];
    for (const b of cases) {
      const view = buildProductView(
        row({ bundleItems: [{ bundle: b }] }),
        categories,
        ctx(),
        settings,
        WEDNESDAY,
      );
      expect(view.bundles).toEqual([]);
    }
  });

  it("marks products without a real choice for direct adding", () => {
    const single = { ...jacket, variants: [{ id: "j-uni", stock: 4 }] };
    const view = buildProductView(
      row({
        bundleItems: [
          { bundle: bundle({ items: [bundle().items[0], { quantity: 1, product: single }] }) },
        ],
      }),
      categories,
      ctx(),
      settings,
      WEDNESDAY,
    );
    expect(view.bundles[0].items.find((i) => i.productId === "p2")?.autoVariantId).toBe("j-uni");
  });
});

describe("buildCardView", () => {
  it("uses the first image and the domain price", () => {
    const card = buildCardView(
      {
        id: "p1",
        slug: "d",
        name: "Dukserica",
        basePrice: 3990,
        categoryId: "duk",
        images: [{ url: "/d.jpg", alt: "" }],
      },
      ctx(),
      TUESDAY,
    );
    expect(card).toEqual({
      id: "p1",
      slug: "d",
      name: "Dukserica",
      imageUrl: "/d.jpg",
      imageAlt: "Dukserica",
      price: 3990,
      finalPrice: 2790,
    });
  });
});
