import { describe, expect, it } from "vitest";

import { DEFAULT_SHIPPING_SETTINGS, type Bundle, type Discount } from "@/domain";

import { buildPricedCart, emptyPricedCart, mergeLines, type VariantRow } from "./cart-pricing";

const NOW = new Date("2026-12-21T10:00:00Z"); // Monday in Sarajevo

function variant(
  id: string,
  overrides: Partial<Omit<VariantRow, "product">> & {
    product?: Partial<VariantRow["product"]>;
  } = {},
): VariantRow {
  const { product, ...rest } = overrides;
  return {
    id,
    sku: `SKU-${id}`,
    stock: 10,
    priceOverride: null,
    colorId: "c-navy",
    color: { name: "Teget" },
    size: { label: "M" },
    ...rest,
    product: {
      id: `p-${id}`,
      name: `Artikal ${id}`,
      slug: `artikal-${id}`,
      basePrice: 3990,
      categoryId: "cat-child",
      status: "PUBLISHED",
      images: [
        { url: "/img/any.jpg", alt: "", colorId: null },
        { url: "/img/navy.jpg", alt: "Teget", colorId: "c-navy" },
      ],
      ...product,
    },
  };
}

const noPricing = { discounts: [], bundles: [], ancestors: {} };

function discount(over: Partial<Discount>): Discount {
  return {
    id: "d1",
    label: "Zimska akcija",
    kind: "CAMPAIGN",
    valueType: "PERCENT",
    value: 30,
    scope: "CATEGORIES",
    categoryIds: ["cat-parent"],
    productIds: [],
    startsAt: null,
    endsAt: null,
    weekdays: [],
    active: true,
    ...over,
  };
}

const build = (input: Partial<Parameters<typeof buildPricedCart>[0]>) =>
  buildPricedCart({
    lines: [],
    variants: [],
    pricing: noPricing,
    shippingSettings: DEFAULT_SHIPPING_SETTINGS,
    zone: null,
    now: NOW,
    ...input,
  });

describe("buildPricedCart", () => {
  it("prices from the variant override, else the product base price", () => {
    const cart = build({
      lines: [
        { variantId: "a", quantity: 2 },
        { variantId: "b", quantity: 1 },
      ],
      variants: [variant("a"), variant("b", { priceOverride: 2500 })],
    });
    expect(cart.items.map((i) => [i.unitPrice, i.lineTotal])).toEqual([
      [3990, 7980],
      [2500, 2500],
    ]);
    expect(cart.subtotal).toBe(10480);
    expect(cart.itemsTotal).toBe(10480);
    expect(cart.canCheckout).toBe(true);
  });

  it("maps product details and prefers the image of the variant's colour", () => {
    const [item] = build({
      lines: [{ variantId: "a", quantity: 1 }],
      variants: [variant("a")],
    }).items;
    expect(item!.product).toEqual({
      id: "p-a",
      name: "Artikal a",
      slug: "artikal-a",
      sku: "SKU-a",
      colorName: "Teget",
      sizeLabel: "M",
      image: { url: "/img/navy.jpg", alt: "Teget" },
    });
  });

  it("falls back to a colour-neutral image with a generated alt text", () => {
    const v = variant("a", { colorId: "c-red", color: { name: "Crvena" } });
    const [item] = build({ lines: [{ variantId: "a", quantity: 1 }], variants: [v] }).items;
    expect(item!.product!.image).toEqual({ url: "/img/any.jpg", alt: "Artikal a, Crvena" });
  });

  it("reports unknown and unpublished variants as unavailable and does not price them", () => {
    const cart = build({
      lines: [
        { variantId: "gone", quantity: 1 },
        { variantId: "draft", quantity: 1 },
        { variantId: "ok", quantity: 1 },
      ],
      variants: [variant("draft", { product: { status: "DRAFT" } }), variant("ok")],
    });
    expect(cart.items.map((i) => [i.variantId, i.status, i.product])).toEqual([
      ["gone", "unavailable", null],
      ["draft", "unavailable", null],
      ["ok", "ok", expect.any(Object)],
    ]);
    expect(cart.itemsTotal).toBe(3990);
    expect(cart.canCheckout).toBe(false);
  });

  it("reports insufficient stock with the available quantity, without clamping", () => {
    const cart = build({
      lines: [
        { variantId: "few", quantity: 5 },
        { variantId: "none", quantity: 1 },
      ],
      variants: [variant("few", { stock: 2 }), variant("none", { stock: 0 })],
    });
    expect(cart.items.map((i) => [i.status, i.quantity, i.available])).toEqual([
      ["insufficient", 5, 2],
      ["insufficient", 1, 0],
    ]);
    expect(cart.canCheckout).toBe(false);
  });

  it("applies discounts by category ancestors and exposes the label", () => {
    const cart = build({
      lines: [{ variantId: "a", quantity: 1 }],
      variants: [variant("a")],
      pricing: {
        discounts: [discount({})],
        bundles: [],
        ancestors: { "cat-child": ["cat-child", "cat-parent"] },
      },
    });
    const [item] = cart.items;
    expect(item!.portions).toEqual([
      {
        quantity: 1,
        unitPrice: 3990,
        finalUnitPrice: 2790,
        lineTotal: 2790,
        discountLabel: "Zimska akcija",
        bundleId: null,
        bundleName: null,
      },
    ]);
    expect(cart.discountTotal).toBe(1200);
    expect(cart.itemsTotal).toBe(2790);
  });

  it("splits a line into bundle and regular portions with the bundle name", () => {
    const bundle: Bundle = {
      id: "b1",
      name: "Komplet zima",
      price: 5000,
      active: true,
      startsAt: null,
      endsAt: null,
      items: [
        { productId: "p-a", quantity: 1 },
        { productId: "p-b", quantity: 1 },
      ],
    };
    const cart = build({
      lines: [
        { variantId: "a", quantity: 2 },
        { variantId: "b", quantity: 1 },
      ],
      variants: [variant("a"), variant("b")],
      pricing: { discounts: [], bundles: [bundle], ancestors: {} },
    });
    const a = cart.items[0]!;
    expect(a.portions.map((p) => [p.quantity, p.bundleName])).toEqual([
      [1, "Komplet zima"],
      [1, null],
    ]);
    expect(a.lineTotal).toBe(a.portions.reduce((s, p) => s + p.lineTotal, 0));
    expect(cart.itemsTotal).toBe(5000 + 3990);
    expect(cart.subtotal - cart.discountTotal).toBe(cart.itemsTotal);
  });

  it("leaves shipping open until the zone is known", () => {
    const cart = build({ lines: [{ variantId: "a", quantity: 1 }], variants: [variant("a")] });
    expect(cart.shipping).toEqual({
      zone: null,
      fee: null,
      kakanjFee: 0,
      bihFee: 1000,
      freeShippingThreshold: null,
    });
    expect(cart.total).toBe(3990);
  });

  it.each([
    ["KAKANJ", 0],
    ["BIH", 1000],
  ] as const)("adds the %s shipping fee to the total", (zone, fee) => {
    const cart = build({
      lines: [{ variantId: "a", quantity: 1 }],
      variants: [variant("a")],
      zone,
    });
    expect(cart.shipping.fee).toBe(fee);
    expect(cart.total).toBe(3990 + fee);
  });

  it("applies the free-shipping threshold from settings", () => {
    const cart = build({
      lines: [{ variantId: "a", quantity: 2 }],
      variants: [variant("a")],
      zone: "BIH",
      shippingSettings: { ...DEFAULT_SHIPPING_SETTINGS, freeShippingThreshold: 5000 },
    });
    expect(cart.shipping.fee).toBe(0);
    expect(cart.total).toBe(7980);
  });
});

describe("mergeLines", () => {
  it("sums duplicate variants in first-seen order", () => {
    expect(
      mergeLines([
        { variantId: "a", quantity: 1 },
        { variantId: "b", quantity: 1 },
        { variantId: "a", quantity: 2 },
      ]),
    ).toEqual([
      { variantId: "a", quantity: 3 },
      { variantId: "b", quantity: 1 },
    ]);
  });
});

describe("emptyPricedCart", () => {
  it("cannot be checked out", () => {
    const cart = emptyPricedCart(DEFAULT_SHIPPING_SETTINGS);
    expect(cart.items).toEqual([]);
    expect(cart.total).toBe(0);
    expect(cart.canCheckout).toBe(false);
  });
});
