import { describe, expect, it } from "vitest";

import {
  carrySize,
  clampQuantity,
  colorSlug,
  isOneSize,
  maxQuantity,
  resolveColor,
  sizeOptions,
  type SelectableVariant,
} from "./product-selection";

describe("colorSlug", () => {
  it("folds diacritics and spaces", () => {
    expect(colorSlug("Kraljevsko plava")).toBe("kraljevsko-plava");
    expect(colorSlug("Rđasta")).toBe("rdjasta");
    expect(colorSlug("Bež")).toBe("bez");
    expect(colorSlug("Narandžasta")).toBe("narandzasta");
    expect(colorSlug("  Baby  roza ")).toBe("baby-roza");
  });
});

describe("resolveColor", () => {
  const colors = [
    { id: "a", slug: "bijela" },
    { id: "b", slug: "crna" },
  ];
  it("finds the color by slug", () => {
    expect(resolveColor(colors, "crna")?.id).toBe("b");
  });
  it("falls back to the first color for unknown or missing slugs", () => {
    expect(resolveColor(colors, "zelena")?.id).toBe("a");
    expect(resolveColor(colors, null)?.id).toBe("a");
    expect(resolveColor(colors, undefined)?.id).toBe("a");
  });
  it("returns null without colors", () => {
    expect(resolveColor([], "crna")).toBeNull();
  });
});

const variants: SelectableVariant[] = [
  { id: "v-a-m", colorId: "a", sizeLabel: "M", sizePosition: 1, stock: 2 },
  { id: "v-a-s", colorId: "a", sizeLabel: "S", sizePosition: 0, stock: 0 },
  { id: "v-a-l", colorId: "a", sizeLabel: "L", sizePosition: 2, stock: 9 },
  { id: "v-b-s", colorId: "b", sizeLabel: "S", sizePosition: 0, stock: 5 },
  { id: "v-b-m", colorId: "b", sizeLabel: "M", sizePosition: 1, stock: -1 },
];

describe("sizeOptions", () => {
  it("returns the color's sizes in size order with availability", () => {
    expect(sizeOptions(variants, "a", 3)).toEqual([
      { label: "S", variantId: "v-a-s", stock: 0, availability: "SOLD_OUT" },
      { label: "M", variantId: "v-a-m", stock: 2, availability: "LOW" },
      { label: "L", variantId: "v-a-l", stock: 9, availability: "AVAILABLE" },
    ]);
  });
  it("treats negative stock as sold out", () => {
    expect(sizeOptions(variants, "b", 3)[1]).toMatchObject({ stock: 0, availability: "SOLD_OUT" });
  });
  it("the low threshold is inclusive", () => {
    expect(sizeOptions(variants, "b", 5)[0].availability).toBe("LOW");
    expect(sizeOptions(variants, "b", 4)[0].availability).toBe("AVAILABLE");
  });
  it("is empty for an unknown color", () => {
    expect(sizeOptions(variants, "x", 3)).toEqual([]);
  });
});

describe("isOneSize / carrySize", () => {
  const uni = [{ label: "UNI", variantId: "u", stock: 4, availability: "AVAILABLE" as const }];
  const soldUni = [{ label: "UNI", variantId: "u", stock: 0, availability: "SOLD_OUT" as const }];

  it("detects one-size products", () => {
    expect(isOneSize(uni)).toBe(true);
    expect(isOneSize(sizeOptions(variants, "a", 3))).toBe(false);
    expect(isOneSize([{ label: "M" }])).toBe(false);
  });
  it("auto-selects the one size when in stock", () => {
    expect(carrySize(uni, null)).toBe("UNI");
    expect(carrySize(soldUni, null)).toBeNull();
  });
  it("keeps the size across a color change only when still in stock", () => {
    const b = sizeOptions(variants, "b", 3);
    expect(carrySize(b, "S")).toBe("S");
    expect(carrySize(b, "M")).toBeNull();
    expect(carrySize(b, "XL")).toBeNull();
    expect(carrySize(b, null)).toBeNull();
  });
});

describe("quantity bounds", () => {
  it("maxQuantity is min(stock, limit) and never negative", () => {
    expect(maxQuantity(3, 20)).toBe(3);
    expect(maxQuantity(50, 20)).toBe(20);
    expect(maxQuantity(0, 20)).toBe(0);
    expect(maxQuantity(-2, 20)).toBe(0);
  });
  it("clampQuantity keeps the request inside 1..max", () => {
    expect(clampQuantity(0, 5)).toBe(1);
    expect(clampQuantity(-3, 5)).toBe(1);
    expect(clampQuantity(7, 5)).toBe(5);
    expect(clampQuantity(2.7, 5)).toBe(2);
    expect(clampQuantity(Number.NaN, 5)).toBe(1);
    expect(clampQuantity(3, 0)).toBe(0);
  });
});
