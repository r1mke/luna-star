import { describe, expect, it } from "vitest";

import {
  replacementPriceDifference,
  resolveConditions,
  resolveReplacements,
} from "./exchange-admin";

const code = (value: string) => expect.objectContaining({ code: value });

describe("resolveReplacements", () => {
  const items = [{ itemId: "i1", productId: "p1", quantity: 2, newVariantId: "v1" }];
  const products = new Map([
    ["v2", "p1"],
    ["x1", "p2"],
  ]);

  it("uses the requested variant unless staff picked another of the same product", () => {
    expect(resolveReplacements(items, [], products)).toEqual([
      { itemId: "i1", variantId: "v1", quantity: 2 },
    ]);
    expect(resolveReplacements(items, [{ itemId: "i1", newVariantId: "v2" }], products)).toEqual([
      { itemId: "i1", variantId: "v2", quantity: 2 },
    ]);
  });

  it("rejects other products, unknown items and missing variants", () => {
    const choose = (itemId: string, newVariantId: string) => () =>
      resolveReplacements(items, [{ itemId, newVariantId }], products);
    expect(choose("i1", "x1")).toThrow(code("WRONG_PRODUCT"));
    expect(choose("i1", "unknown")).toThrow(code("WRONG_PRODUCT"));
    expect(choose("i9", "v2")).toThrow(code("UNKNOWN_ITEM"));
    expect(() => resolveReplacements([{ ...items[0]!, newVariantId: null }], [], products)).toThrow(
      code("REPLACEMENT_MISSING"),
    );
  });
});

describe("replacementPriceDifference", () => {
  it("is the signed difference for all pieces", () => {
    expect(replacementPriceDifference({ unitPrice: 3000, quantity: 2 }, 3500)).toBe(1000);
    expect(replacementPriceDifference({ unitPrice: 3000, quantity: 1 }, 2500)).toBe(-500);
    expect(replacementPriceDifference({ unitPrice: 3000, quantity: 1 }, 3000)).toBe(0);
  });
});

describe("resolveConditions", () => {
  it("needs one condition per item and nothing else", () => {
    const given = [{ itemId: "a", condition: "RESTOCK" }];
    expect(resolveConditions(["a"], given).get("a")).toBe("RESTOCK");
    expect(() => resolveConditions(["a", "b"], given)).toThrow(code("CONDITION_MISSING"));
    expect(() => resolveConditions(["b"], given)).toThrow(code("UNKNOWN_ITEM"));
  });
});
