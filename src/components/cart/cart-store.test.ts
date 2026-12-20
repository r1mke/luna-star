import { describe, expect, it } from "vitest";

import { LIMITS } from "@/shared/limits";

import { __testing } from "./cart-store";

const { sanitize } = __testing;

describe("cart sanitize", () => {
  it("drops garbage and merges duplicates", () => {
    expect(
      sanitize([
        { variantId: "a", quantity: 1 },
        { variantId: "a", quantity: 2 },
        { variantId: "", quantity: 1 },
        { variantId: "b", quantity: 0 },
        { variantId: "c", quantity: 1.5 },
        { variantId: "d", price: 1 },
        null,
        "x",
      ]),
    ).toEqual([{ variantId: "a", quantity: 3 }]);
  });

  it("caps quantity per line", () => {
    expect(sanitize([{ variantId: "a", quantity: 999 }])).toEqual([
      { variantId: "a", quantity: LIMITS.QUANTITY_MAX },
    ]);
  });

  it("ignores non-arrays", () => {
    expect(sanitize({ variantId: "a" })).toEqual([]);
  });
});
