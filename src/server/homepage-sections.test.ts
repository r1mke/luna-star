import { describe, expect, it } from "vitest";

import type { Discount } from "@/domain";

import { selectVisibleSections, type SectionRow } from "./homepage-sections";

const NOW = new Date("2026-12-22T10:00:00Z"); // Tuesday

const section = (
  id: string,
  type: string,
  config: unknown,
  extra: Partial<SectionRow> = {},
): SectionRow => ({
  id,
  type,
  title: null,
  position: 0,
  enabled: true,
  startsAt: null,
  endsAt: null,
  config,
  discountId: null,
  ...extra,
});

const weekly = (weekdays: number[]): Discount => ({
  id: "tue",
  label: "Akcija utorkom",
  kind: "WEEKLY",
  valueType: "PERCENT",
  value: 30,
  scope: "ALL",
  categoryIds: [],
  productIds: [],
  startsAt: null,
  endsAt: null,
  weekdays,
  active: true,
});

const banner = section("b", "PROMO_BANNER", { text: "Utorkom −30%" }, { discountId: "tue" });

describe("selectVisibleSections", () => {
  it("orders by position and keeps valid configs", () => {
    const out = selectVisibleSections(
      [
        section("t", "TRUST_BAR", { items: [{ icon: "truck", text: "Dostava" }] }, { position: 2 }),
        section("g", "PRODUCT_GRID", { source: "on_sale", limit: 4 }, { position: 1 }),
      ],
      [],
      NOW,
    );
    expect(out.map((s) => s.id)).toEqual(["g", "t"]);
    expect(out[0]).toMatchObject({ config: { source: "sale", limit: 4 } });
  });

  it("respects enabled and the od–do window", () => {
    const out = selectVisibleSections(
      [
        section("off", "BUNDLES", {}, { enabled: false }),
        section("future", "BUNDLES", {}, { startsAt: new Date("2026-12-23T00:00:00Z") }),
        section("past", "BUNDLES", {}, { endsAt: NOW }),
        section("now", "BUNDLES", {}),
      ],
      [],
      NOW,
    );
    expect(out.map((s) => s.id)).toEqual(["now"]);
    expect(out[0]).toMatchObject({ config: { limit: 3 } });
  });

  it("shows a discount-linked banner only while the discount is active", () => {
    expect(selectVisibleSections([banner], [weekly([2])], NOW)).toHaveLength(1);
    expect(selectVisibleSections([banner], [weekly([3])], NOW)).toHaveLength(0);
    expect(selectVisibleSections([banner], [], NOW)).toHaveLength(0);
  });

  it("skips unknown types and invalid configs", () => {
    const out = selectVisibleSections(
      [
        section("x", "BLOG", {}),
        section("h", "HERO", { slides: [] }),
        section("c", "CATEGORIES", { categorySlugs: "zene" }),
        section("p", "PROMO_BAR", { messages: ["Besplatna dostava"] }),
        section("bad-link", "PROMO_BANNER", { text: "x", ctaHref: "javascript:alert(1)" }),
      ],
      [],
      NOW,
    );
    expect(out.map((s) => s.id)).toEqual(["p"]);
  });
});
