import { describe, expect, it } from "vitest";

import { isDomainError } from "./errors";
import {
  allocateBundlePrice,
  bestDiscountFor,
  type Bundle,
  type CartLine,
  type Discount,
  discountCovers,
  getProductPriceDisplay,
  isBundleActive,
  isDiscountActive,
  isValidBundle,
  type PricedCart,
  priceCart,
} from "./pricing";

const NOW = new Date("2026-12-16T10:00:00Z"); // Wednesday
const MON_2330_UTC = new Date("2026-12-21T23:30:00Z"); // Tuesday 00:30 in Sarajevo
const MON_2230_UTC = new Date("2026-12-21T22:30:00Z"); // Monday 23:30 in Sarajevo

function discount(overrides: Partial<Discount> & Pick<Discount, "id">): Discount {
  return {
    label: `Popust ${overrides.id}`,
    kind: "CAMPAIGN",
    valueType: "PERCENT",
    value: 10,
    scope: "ALL",
    categoryIds: [],
    productIds: [],
    startsAt: null,
    endsAt: null,
    weekdays: [],
    active: true,
    ...overrides,
  };
}

function line(productId: string, unitPrice: number, quantity = 1, extra: Partial<CartLine> = {}) {
  return {
    variantId: `${productId}-v`,
    productId,
    categoryIds: [],
    unitPrice,
    quantity,
    ...extra,
  } satisfies CartLine;
}

function bundle(
  id: string,
  price: number,
  items: Bundle["items"],
  extra: Partial<Bundle> = {},
): Bundle {
  return {
    id,
    name: `Komplet ${id}`,
    price,
    active: true,
    startsAt: null,
    endsAt: null,
    items,
    ...extra,
  };
}

function price(
  cart: CartLine[],
  discounts: Discount[] = [],
  bundles: Bundle[] = [],
  now = NOW,
): PricedCart {
  return priceCart({ cart, discounts, bundles, now });
}

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return isDomainError(error) ? error.code : "NOT_DOMAIN_ERROR";
  }
  return undefined;
}

describe("discount activity", () => {
  it("respects the active flag", () => {
    expect(isDiscountActive(discount({ id: "a" }), NOW)).toBe(true);
    expect(isDiscountActive(discount({ id: "a", active: false }), NOW)).toBe(false);
  });

  it("uses a half-open [startsAt, endsAt) window", () => {
    const d = discount({
      id: "a",
      startsAt: new Date("2026-12-01T00:00:00Z"),
      endsAt: new Date("2026-12-16T10:00:00Z"),
    });
    expect(isDiscountActive(d, new Date("2026-11-30T23:59:59Z"))).toBe(false); // future
    expect(isDiscountActive(d, new Date("2026-12-01T00:00:00Z"))).toBe(true);
    expect(isDiscountActive(d, new Date("2026-12-16T09:59:59Z"))).toBe(true);
    expect(isDiscountActive(d, NOW)).toBe(false); // expired (end exclusive)
  });

  it("WEEKLY uses the Sarajevo weekday", () => {
    const tuesday = discount({ id: "tue", kind: "WEEKLY", weekdays: [2], value: 30 });
    expect(isDiscountActive(tuesday, MON_2330_UTC)).toBe(true);
    expect(isDiscountActive(tuesday, MON_2230_UTC)).toBe(false);
    expect(isDiscountActive(tuesday, NOW)).toBe(false); // Wednesday
  });

  it("WEEKLY with no weekdays is never active; CAMPAIGN ignores weekdays", () => {
    expect(isDiscountActive(discount({ id: "w", kind: "WEEKLY", weekdays: [] }), NOW)).toBe(false);
    expect(isDiscountActive(discount({ id: "c", kind: "CAMPAIGN", weekdays: [1] }), NOW)).toBe(
      true,
    );
  });

  it("WEEKLY also respects its date window", () => {
    const d = discount({
      id: "w",
      kind: "WEEKLY",
      weekdays: [2],
      endsAt: new Date("2026-12-21T00:00:00Z"),
    });
    expect(isDiscountActive(d, MON_2330_UTC)).toBe(false);
  });
});

describe("discount scope", () => {
  it("ALL covers everything", () => {
    expect(discountCovers(discount({ id: "a" }), "p1", [])).toBe(true);
  });

  it("PRODUCTS covers listed products only", () => {
    const d = discount({ id: "a", scope: "PRODUCTS", productIds: ["p1"] });
    expect(discountCovers(d, "p1", [])).toBe(true);
    expect(discountCovers(d, "p2", [])).toBe(false);
  });

  it("CATEGORIES matches the product's category or any ancestor", () => {
    const d = discount({ id: "a", scope: "CATEGORIES", categoryIds: ["women"] });
    expect(discountCovers(d, "p1", ["women-tops", "women"])).toBe(true);
    expect(discountCovers(d, "p1", ["men-tops", "men"])).toBe(false);
    expect(discountCovers(d, "p1", [])).toBe(false);
  });
});

describe("bestDiscountFor / single line pricing", () => {
  it("no discount → full price", () => {
    const result = price([line("p1", 3990, 2)]);
    expect(result.lines).toEqual([
      {
        variantId: "p1-v",
        productId: "p1",
        quantity: 2,
        unitPrice: 3990,
        finalUnitPrice: 3990,
        appliedDiscount: null,
        bundleId: null,
        lineTotal: 7980,
      },
    ]);
    expect(result).toMatchObject({ subtotal: 7980, discountTotal: 0, itemsTotal: 7980 });
  });

  it("picks fixed when it is cheaper than percent", () => {
    const discounts = [
      discount({ id: "pct", value: 20 }), // 3990 → 3190
      discount({ id: "fix", valueType: "FIXED", value: 1000 }), // 3990 → 2990
    ];
    const [l] = price([line("p1", 3990)], discounts).lines;
    expect(l.finalUnitPrice).toBe(2990);
    expect(l.appliedDiscount).toEqual({ id: "fix", label: "Popust fix" });
  });

  it("picks percent when it is cheaper than fixed (discounts never stack)", () => {
    const discounts = [
      discount({ id: "fix", valueType: "FIXED", value: 1000 }), // 10000 → 9000
      discount({ id: "pct", value: 20 }), // 10000 → 8000
    ];
    const result = price([line("p1", 10000, 3)], discounts);
    expect(result.lines[0]).toMatchObject({
      finalUnitPrice: 8000,
      appliedDiscount: { id: "pct" },
      lineTotal: 24000,
    });
    expect(result).toMatchObject({ subtotal: 30000, discountTotal: 6000, itemsTotal: 24000 });
  });

  it("breaks ties by lower id", () => {
    const discounts = [
      discount({ id: "b", value: 50 }), // 2000 → 1000
      discount({ id: "a", valueType: "FIXED", value: 1000 }), // 2000 → 1000
    ];
    expect(price([line("p1", 2000)], discounts).lines[0].appliedDiscount?.id).toBe("a");
    expect(price([line("p1", 2000)], [...discounts].reverse()).lines[0].appliedDiscount?.id).toBe(
      "a",
    );
  });

  it("ignores expired, future and inactive discounts", () => {
    const discounts = [
      discount({ id: "expired", value: 50, endsAt: new Date("2026-12-01T00:00:00Z") }),
      discount({ id: "future", value: 50, startsAt: new Date("2027-01-01T00:00:00Z") }),
      discount({ id: "off", value: 50, active: false }),
      discount({ id: "ok", value: 10 }),
    ];
    expect(price([line("p1", 3990)], discounts).lines[0]).toMatchObject({
      finalUnitPrice: 3590,
      appliedDiscount: { id: "ok" },
    });
  });

  it("ignores discounts that would make the price 0 or not lower it", () => {
    const zero = discount({ id: "all", valueType: "FIXED", value: 5000 }); // 3990 → 0
    const tiny = discount({ id: "tiny", value: 1 }); // 10 → 10 (rounding)
    expect(price([line("p1", 3990)], [zero]).lines[0].appliedDiscount).toBeNull();
    expect(price([line("p2", 10)], [tiny]).lines[0].appliedDiscount).toBeNull();
  });

  it("applies a weekly Tuesday discount on Monday 23:30 UTC (Tuesday in Sarajevo)", () => {
    const tuesday = discount({
      id: "tue",
      label: "Akcija utorkom",
      kind: "WEEKLY",
      weekdays: [2],
      value: 30,
      scope: "CATEGORIES",
      categoryIds: ["women"],
    });
    const cart = [line("p1", 3990, 1, { categoryIds: ["dresses", "women"] })];
    expect(price(cart, [tuesday], [], MON_2330_UTC).lines[0]).toMatchObject({
      finalUnitPrice: 2790,
      appliedDiscount: { id: "tue", label: "Akcija utorkom" },
    });
    expect(price(cart, [tuesday], [], MON_2230_UTC).lines[0].appliedDiscount).toBeNull();
  });

  it("applies a category discount via an ancestor category", () => {
    const d = discount({ id: "kids", scope: "CATEGORIES", categoryIds: ["kids"], value: 20 });
    const result = price(
      [
        line("p1", 2000, 1, { categoryIds: ["kids-shoes", "shoes", "kids"] }),
        line("p2", 2000, 1, { categoryIds: ["men-shoes", "shoes"] }),
      ],
      [d],
    );
    expect(result.lines.map((l) => l.finalUnitPrice)).toEqual([1600, 2000]);
  });

  it("applies a product-scoped discount only to that product", () => {
    const d = discount({ id: "p", scope: "PRODUCTS", productIds: ["p2"], value: 50 });
    const result = price([line("p1", 2000), line("p2", 2000)], [d]);
    expect(result.lines.map((l) => l.finalUnitPrice)).toEqual([2000, 1000]);
  });

  it("returns null from bestDiscountFor when nothing applies", () => {
    expect(bestDiscountFor({ productId: "p", categoryIds: [], unitPrice: 1000 }, [], NOW)).toBe(
      null,
    );
  });

  it("validates cart lines", () => {
    expect(codeOf(() => price([line("p1", 1000, 0)]))).toBe("INVALID_QUANTITY");
    expect(codeOf(() => price([line("p1", 1000, 1.5)]))).toBe("INVALID_QUANTITY");
    expect(codeOf(() => price([line("p1", -1)]))).toBe("INVALID_AMOUNT");
    expect(codeOf(() => price([line("p1", 39.9)]))).toBe("INVALID_AMOUNT");
  });

  it("throws on a malformed discount value", () => {
    expect(codeOf(() => price([line("p1", 1000)], [discount({ id: "x", value: 95 })]))).toBe(
      "INVALID_PERCENT",
    );
  });

  it("prices an empty cart as zero", () => {
    expect(price([])).toEqual({ lines: [], subtotal: 0, discountTotal: 0, itemsTotal: 0 });
  });
});

describe("getProductPriceDisplay", () => {
  it("without discount", () => {
    expect(
      getProductPriceDisplay({ productId: "p", categoryIds: [], price: 3990 }, [], NOW),
    ).toEqual({ price: 3990, finalPrice: 3990, discountLabel: null, percentOff: null });
  });

  it("with the best discount", () => {
    const discounts = [
      discount({ id: "a", label: "Zimska akcija", value: 30 }),
      discount({ id: "b", value: 10 }),
    ];
    expect(
      getProductPriceDisplay({ productId: "p", categoryIds: [], price: 3990 }, discounts, NOW),
    ).toEqual({ price: 3990, finalPrice: 2790, discountLabel: "Zimska akcija", percentOff: 30 });
  });

  it("computes percentOff for fixed discounts", () => {
    const d = discount({ id: "f", valueType: "FIXED", value: 1000 });
    expect(
      getProductPriceDisplay({ productId: "p", categoryIds: [], price: 4000 }, [d], NOW).percentOff,
    ).toBe(25);
  });
});

describe("bundles", () => {
  const AB = bundle("ab", 4000, [
    { productId: "A", quantity: 1 },
    { productId: "B", quantity: 1 },
  ]);

  it("applies a bundle when all products are in the cart and distributes the price", () => {
    const result = price([line("A", 3000), line("B", 2000)], [], [AB]);
    // saving 1000: B gets floor(1000 × 2000 / 5000) = 400, A (most expensive) the rest = 600
    expect(result.lines).toEqual([
      expect.objectContaining({
        productId: "A",
        finalUnitPrice: 2400,
        bundleId: "ab",
        quantity: 1,
      }),
      expect.objectContaining({
        productId: "B",
        finalUnitPrice: 1600,
        bundleId: "ab",
        quantity: 1,
      }),
    ]);
    expect(result.lines.every((l) => l.appliedDiscount === null)).toBe(true);
    expect(result).toMatchObject({ subtotal: 5000, discountTotal: 1000, itemsTotal: 4000 });
  });

  it("is not applied when individual discounts are cheaper", () => {
    const d = discount({ id: "d", value: 30 }); // A 2100 + B 1400 = 3500 < 4000
    const result = price([line("A", 3000), line("B", 2000)], [d], [AB]);
    expect(result.lines.every((l) => l.bundleId === null)).toBe(true);
    expect(result.itemsTotal).toBe(3500);
  });

  it("is not applied when it costs the same as buying separately", () => {
    const result = price([line("A", 2000), line("B", 2000)], [], [AB]);
    expect(result.lines.every((l) => l.bundleId === null)).toBe(true);
  });

  it("compares against discounted individual prices and allocates from them", () => {
    const d = discount({ id: "d", value: 10 }); // A 2700 + B 1800 = 4500 > 4000
    const result = price([line("A", 3000), line("B", 2000)], [d], [AB]);
    expect(result.itemsTotal).toBe(4000);
    expect(result.discountTotal).toBe(1000);
    // saving vs individual = 500: B floor(500 × 1800 / 4500) = 200 → 1600; A → 2400
    expect(result.lines.map((l) => [l.productId, l.finalUnitPrice])).toEqual([
      ["A", 2400],
      ["B", 1600],
    ]);
  });

  it("applies two sets and leaves the rest priced individually (line split)", () => {
    const d = discount({ id: "d", scope: "PRODUCTS", productIds: ["B"], value: 10 });
    const result = price([line("A", 3000, 2), line("B", 2000, 3)], [d], [AB]);
    expect(result.lines).toEqual([
      expect.objectContaining({ productId: "A", quantity: 2, bundleId: "ab", lineTotal: 5000 }),
      expect.objectContaining({ productId: "B", quantity: 2, bundleId: "ab", lineTotal: 3000 }),
      expect.objectContaining({
        productId: "B",
        quantity: 1,
        bundleId: null,
        finalUnitPrice: 1800,
        appliedDiscount: { id: "d", label: "Popust d" },
      }),
    ]);
    expect(result.itemsTotal).toBe(8000 + 1800);
  });

  it("does not apply a partial bundle", () => {
    const result = price([line("A", 3000, 5)], [], [AB]);
    expect(result.lines[0].bundleId).toBeNull();
    expect(result.itemsTotal).toBe(15000);
  });

  it("requires the item quantities of the bundle", () => {
    const AAB = bundle("aab", 2500, [
      { productId: "A", quantity: 2 },
      { productId: "B", quantity: 1 },
    ]);
    expect(price([line("A", 1000, 1), line("B", 1000)], [], [AAB]).itemsTotal).toBe(2000);

    const result = price([line("A", 1000, 2), line("B", 1000)], [], [AAB]);
    // units [A, A, B] all 1000; saving 500 → 166, 166, last (B) 168
    expect(result.lines.map((l) => [l.productId, l.quantity, l.finalUnitPrice])).toEqual([
      ["A", 2, 834],
      ["B", 1, 832],
    ]);
    expect(result.itemsTotal).toBe(2500);
  });

  it("splits one cart line when its bundle units get different prices", () => {
    const BAA = bundle("baa", 2500, [
      { productId: "B", quantity: 1 },
      { productId: "A", quantity: 2 },
    ]);
    const result = price([line("A", 1000, 3), line("B", 1000)], [], [BAA]);
    expect(
      result.lines.map((l) => [l.productId, l.quantity, l.finalUnitPrice, l.bundleId]),
    ).toEqual([
      ["A", 1, 832, "baa"],
      ["A", 1, 834, "baa"],
      ["A", 1, 1000, null],
      ["B", 1, 834, "baa"],
    ]);
    expect(result.itemsTotal).toBe(3500);
  });

  it("consumes the most expensive variant of a product first", () => {
    const result = price(
      [
        line("A", 2500, 1, { variantId: "A-cheap" }),
        line("A", 3000, 1, { variantId: "A-pricey" }),
        line("B", 2000),
      ],
      [],
      [AB],
    );
    const bundled = result.lines.filter((l) => l.bundleId === "ab").map((l) => l.variantId);
    expect(bundled).toEqual(["A-pricey", "B-v"]);
    expect(result.itemsTotal).toBe(4000 + 2500);
  });

  it("resolves overlapping bundles greedily by highest saving per set", () => {
    const AC = bundle("ac", 3500, [
      { productId: "A", quantity: 1 },
      { productId: "C", quantity: 1 },
    ]);
    // A 3000, B 2000, C 2000: ab saves 1000, ac saves 1500 → ac wins the single A
    const one = price([line("A", 3000), line("B", 2000), line("C", 2000)], [], [AB, AC]);
    expect(one.lines.map((l) => [l.productId, l.bundleId])).toEqual([
      ["A", "ac"],
      ["B", null],
      ["C", "ac"],
    ]);
    expect(one.itemsTotal).toBe(3500 + 2000);

    // With two A's both bundles get a set.
    const two = price([line("A", 3000, 2), line("B", 2000), line("C", 2000)], [], [AB, AC]);
    expect(two.itemsTotal).toBe(3500 + 4000);
    expect(new Set(two.lines.map((l) => l.bundleId))).toEqual(new Set(["ab", "ac"]));
  });

  it("breaks equal savings by lower bundle id", () => {
    const AC = bundle("ac", 4000, [
      { productId: "A", quantity: 1 },
      { productId: "C", quantity: 1 },
    ]);
    const cart = [line("A", 3000), line("B", 2000), line("C", 2000)]; // both save 1000
    expect(price(cart, [], [AC, AB]).lines.find((l) => l.productId === "A")?.bundleId).toBe("ab");
  });

  it("ignores inactive, out-of-window and invalid bundles", () => {
    const cart = [line("A", 3000), line("B", 2000)];
    const ignored = [
      bundle("off", 1000, AB.items, { active: false }),
      bundle("old", 1000, AB.items, { endsAt: new Date("2026-01-01T00:00:00Z") }),
      bundle("new", 1000, AB.items, { startsAt: new Date("2027-01-01T00:00:00Z") }),
      bundle("single", 1000, [{ productId: "A", quantity: 1 }]),
      bundle("dup", 1000, [
        { productId: "A", quantity: 1 },
        { productId: "A", quantity: 1 },
      ]),
      bundle("zero", 0, AB.items),
      bundle("badqty", 1000, [
        { productId: "A", quantity: 0 },
        { productId: "B", quantity: 1 },
      ]),
    ];
    expect(price(cart, [], ignored).itemsTotal).toBe(5000);
  });

  it("isBundleActive / isValidBundle", () => {
    expect(isBundleActive(AB, NOW)).toBe(true);
    expect(isBundleActive({ ...AB, active: false }, NOW)).toBe(false);
    expect(isValidBundle(AB)).toBe(true);
    expect(isValidBundle({ ...AB, price: 10.5 })).toBe(false);
  });
});

describe("allocateBundlePrice", () => {
  it("sums exactly and gives the remainder to the most expensive unit", () => {
    expect(allocateBundlePrice([1000, 1000, 1000], 2000)).toEqual([667, 667, 666]);
    expect(allocateBundlePrice([3000, 1000], 3000)).toEqual([2250, 750]);
    expect(allocateBundlePrice([0, 0], 0)).toEqual([0, 0]);
    expect(allocateBundlePrice([1500, 2500], 4000)).toEqual([1500, 2500]);
  });

  it("rejects impossible input", () => {
    expect(codeOf(() => allocateBundlePrice([], 0))).toBe("INVALID_BUNDLE_ALLOCATION");
    expect(codeOf(() => allocateBundlePrice([1000], 2000))).toBe("INVALID_BUNDLE_ALLOCATION");
    expect(codeOf(() => allocateBundlePrice([1000], -1))).toBe("INVALID_BUNDLE_ALLOCATION");
  });

  it("guards against negative unit prices in degenerate cases", () => {
    // 5 units of 1 and one of 1: saving 5 → floors 0, remainder 5 on the last unit (price 1)
    expect(codeOf(() => allocateBundlePrice([1, 1, 1, 1, 1, 1], 1))).toBe(
      "INVALID_BUNDLE_ALLOCATION",
    );
  });
});

// ---------------------------------------------------------------------------
// Property test: invariants over many generated carts (seeded, deterministic)
// ---------------------------------------------------------------------------

function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("priceCart invariants (property test)", () => {
  const PRODUCTS = ["A", "B", "C", "D", "E", "F"];
  const CATEGORIES: Record<string, string[]> = {
    A: ["tops", "women"],
    B: ["dresses", "women"],
    C: ["shirts", "men"],
    D: ["shoes", "men"],
    E: ["kids"],
    F: [],
  };

  it("holds for 2000 random carts", () => {
    const next = rng(20261220);
    const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
    const pick = <T>(items: readonly T[]) => items[int(0, items.length - 1)];

    for (let run = 0; run < 2000; run++) {
      const cart: CartLine[] = [];
      const lineCount = int(0, 6);
      for (let i = 0; i < lineCount; i++) {
        const productId = pick(PRODUCTS);
        cart.push({
          variantId: `${productId}-${i}`,
          productId,
          categoryIds: CATEGORIES[productId],
          unitPrice: int(1, 300) * 10 + pick([0, 0, 5, 9]),
          quantity: int(1, 4),
        });
      }

      const discounts: Discount[] = [];
      for (let i = 0, n = int(0, 4); i < n; i++) {
        const scope = pick(["ALL", "CATEGORIES", "PRODUCTS"] as const);
        const valueType = pick(["PERCENT", "FIXED"] as const);
        discounts.push(
          discount({
            id: `d${i}`,
            kind: pick(["CAMPAIGN", "WEEKLY"] as const),
            weekdays: [int(1, 7), int(1, 7)],
            valueType,
            value: valueType === "PERCENT" ? int(1, 90) : int(1, 2000),
            scope,
            categoryIds: [pick(["women", "men", "kids", "tops"])],
            productIds: [pick(PRODUCTS)],
            active: next() > 0.1,
          }),
        );
      }

      const bundles: Bundle[] = [];
      for (let i = 0, n = int(0, 3); i < n; i++) {
        const first = pick(PRODUCTS);
        const second = pick(PRODUCTS.filter((p) => p !== first));
        bundles.push(
          bundle(`b${i}`, int(10, 600) * 10, [
            { productId: first, quantity: int(1, 2) },
            { productId: second, quantity: int(1, 2) },
          ]),
        );
      }

      const now = new Date(Date.UTC(2026, 0, 1) + int(0, 365 * 24) * 3600 * 1000);
      const result = priceCart({ cart, discounts, bundles, now });
      const withoutBundles = priceCart({ cart, discounts, bundles: [], now });

      // money invariant
      expect(result.subtotal - result.discountTotal).toBe(result.itemsTotal);
      expect(result.lines.reduce((s, l) => s + l.lineTotal, 0)).toBe(result.itemsTotal);
      expect(result.subtotal).toBe(cart.reduce((s, l) => s + l.unitPrice * l.quantity, 0));

      for (const l of result.lines) {
        expect(Number.isInteger(l.finalUnitPrice)).toBe(true);
        expect(l.finalUnitPrice).toBeGreaterThanOrEqual(0);
        expect(l.finalUnitPrice).toBeLessThanOrEqual(l.unitPrice);
        expect(l.lineTotal).toBe(l.finalUnitPrice * l.quantity);
        expect(l.quantity).toBeGreaterThan(0);
        if (l.bundleId !== null) expect(l.appliedDiscount).toBeNull();
      }

      // quantities are preserved per cart line (variantIds are unique here)
      for (const c of cart) {
        const qty = result.lines
          .filter((l) => l.variantId === c.variantId)
          .reduce((s, l) => s + l.quantity, 0);
        expect(qty).toBe(c.quantity);
      }

      // bundles never make the cart more expensive
      expect(result.itemsTotal).toBeLessThanOrEqual(withoutBundles.itemsTotal);

      // each bundle's lines add up to a whole number of sets
      for (const b of bundles) {
        const total = result.lines
          .filter((l) => l.bundleId === b.id)
          .reduce((s, l) => s + l.lineTotal, 0);
        expect(total % b.price).toBe(0);
      }
    }
  });
});
