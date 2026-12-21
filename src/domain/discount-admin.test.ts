import { describe, expect, it } from "vitest";

import { bundleSaving, discountPhase, discountPreview, periodPhase } from "./discount-admin";
import type { Discount } from "./pricing";

const NOW = new Date("2026-12-21T10:00:00Z"); // Monday
const at = (iso: string) => new Date(iso);
const discount = (over: Partial<Discount> = {}): Discount => ({
  id: "d1",
  label: "Test",
  kind: "CAMPAIGN",
  valueType: "PERCENT",
  value: 20,
  scope: "ALL",
  categoryIds: [],
  productIds: [],
  startsAt: null,
  endsAt: null,
  weekdays: [],
  active: true,
  ...over,
});

describe("discountPhase", () => {
  it.each([
    ["ACTIVE", {}],
    ["OFF", { active: false }],
    ["SCHEDULED", { startsAt: at("2026-12-22T00:00:00Z") }],
    ["EXPIRED", { endsAt: NOW }],
    ["EXPIRED", { endsAt: at("2026-12-01T00:00:00Z"), active: false }],
    ["ACTIVE", { kind: "WEEKLY", weekdays: [1] }],
    ["WAITING", { kind: "WEEKLY", weekdays: [2] }],
  ] as const)("%s", (phase, over) => {
    expect(discountPhase(discount(over as Partial<Discount>), NOW)).toBe(phase);
  });
});

it("periodPhase covers switch and period", () => {
  const item = { active: true, startsAt: null, endsAt: null };
  expect(periodPhase(item, NOW)).toBe("ACTIVE");
  expect(periodPhase({ ...item, active: false }, NOW)).toBe("OFF");
  expect(periodPhase({ ...item, startsAt: at("2027-01-01T00:00:00Z") }, NOW)).toBe("SCHEDULED");
  expect(periodPhase({ ...item, endsAt: at("2026-01-01T00:00:00Z") }, NOW)).toBe("EXPIRED");
});

describe("discountPreview", () => {
  const products = [
    { productId: "p1", name: "Majica", categoryIds: ["c1", "root"], price: 1990 },
    { productId: "p2", name: "Torba", categoryIds: ["c2"], price: 500 },
  ];

  it("lists only covered products with domain prices", () => {
    const rows = discountPreview(
      discount({ scope: "CATEGORIES", categoryIds: ["root"] }),
      products,
      [],
      NOW,
    );
    expect(rows).toEqual([
      { productId: "p1", name: "Majica", price: 1990, discounted: 1590, betterLabel: null },
    ]);
  });
  it("flags products where the fixed amount does not apply", () => {
    const rows = discountPreview(discount({ valueType: "FIXED", value: 500 }), products, [], NOW);
    expect(rows.map((r) => r.discounted)).toEqual([1490, null]);
  });
  it("names a better active discount and ignores the edited one", () => {
    const others = [discount(), discount({ id: "d2", label: "Bolje", value: 50 })];
    const rows = discountPreview(discount(), products, others, NOW);
    expect(rows.map((r) => r.betterLabel)).toEqual(["Bolje", "Bolje"]);
  });
});

it("bundleSaving sums quantities", () => {
  expect(
    bundleSaving(
      [
        { price: 1000, quantity: 2 },
        { price: 500, quantity: 1 },
      ],
      2000,
    ),
  ).toEqual({
    sum: 2500,
    saving: 500,
  });
});
