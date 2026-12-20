import { describe, expect, it } from "vitest";

import { availableSizes, isLowStock, stockBadge } from "./stock";

describe("isLowStock", () => {
  it.each([
    [0, 3, false],
    [1, 3, true],
    [3, 3, true],
    [4, 3, false],
    [-1, 3, false],
  ])("stock %i threshold %i → %s", (stock, threshold, expected) => {
    expect(isLowStock(stock, threshold)).toBe(expected);
  });
});

describe("stockBadge", () => {
  it.each([
    [0, 3, "OUT_OF_STOCK"],
    [-2, 3, "OUT_OF_STOCK"],
    [1, 3, "LAST_PIECES"],
    [3, 3, "LAST_PIECES"],
    [4, 3, null],
    [1, 0, null],
  ])("total %i threshold %i → %s", (total, threshold, expected) => {
    expect(stockBadge(total, threshold)).toBe(expected);
  });
});

describe("availableSizes", () => {
  it("keeps sizes with stock, deduplicated, in the given order", () => {
    expect(
      availableSizes([
        { size: "S", stock: 0 },
        { size: "M", stock: 2 },
        { size: "L", stock: 1 },
        { size: "M", stock: 5 }, // another colour
        { size: "S", stock: 1 }, // another colour has S
        { size: "XL", stock: 0 },
        { size: null, stock: 3 },
      ]),
    ).toEqual(["M", "L", "S"]);
  });

  it("returns an empty list when nothing is in stock", () => {
    expect(availableSizes([{ size: "S", stock: 0 }])).toEqual([]);
    expect(availableSizes([])).toEqual([]);
  });
});
