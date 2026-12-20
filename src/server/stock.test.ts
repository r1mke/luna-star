import { describe, expect, it } from "vitest";

import { normalizeStockLines, OutOfStockError } from "./stock";

describe("normalizeStockLines", () => {
  it("merges duplicate variants and sorts by id (fixed lock order)", () => {
    expect(
      normalizeStockLines([
        { variantId: "c", quantity: 1 },
        { variantId: "a", quantity: 2 },
        { variantId: "c", quantity: 3 },
      ]),
    ).toEqual([
      { variantId: "a", quantity: 2 },
      { variantId: "c", quantity: 4 },
    ]);
  });

  it.each([0, -1, 1.5, Number.NaN])("rejects quantity %s", (quantity) => {
    expect(() => normalizeStockLines([{ variantId: "a", quantity }])).toThrow(RangeError);
  });
});

describe("OutOfStockError", () => {
  it("lists the short variants", () => {
    const error = new OutOfStockError(["a", "b"]);
    expect(error.variantIds).toEqual(["a", "b"]);
    expect(error.name).toBe("OutOfStockError");
  });
});
