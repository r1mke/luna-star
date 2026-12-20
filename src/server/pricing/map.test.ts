import { describe, expect, it } from "vitest";

import { buildAncestorMap, toDomainBundle, toDomainDiscount } from "./map";

describe("buildAncestorMap", () => {
  it("lists the category and all its ancestors, nearest first", () => {
    const map = buildAncestorMap([
      { id: "zene", parentId: null },
      { id: "dukserice", parentId: "zene" },
      { id: "x", parentId: "dukserice" },
    ]);
    expect(map.x).toEqual(["x", "dukserice", "zene"]);
    expect(map.zene).toEqual(["zene"]);
  });

  it("stops on cycles", () => {
    const map = buildAncestorMap([
      { id: "a", parentId: "b" },
      { id: "b", parentId: "a" },
    ]);
    expect(map.a).toEqual(["a", "b"]);
  });

  it("tolerates a missing parent", () => {
    expect(buildAncestorMap([{ id: "a", parentId: "gone" }]).a).toEqual(["a", "gone"]);
  });
});

describe("row mappers", () => {
  it("maps discount join rows to id lists", () => {
    const d = toDomainDiscount({
      id: "d1",
      label: "Akcija utorkom",
      kind: "WEEKLY",
      valueType: "PERCENT",
      value: 30,
      scope: "CATEGORIES",
      startsAt: null,
      endsAt: null,
      weekdays: [2],
      active: true,
      categories: [{ categoryId: "c1" }],
      products: [],
    });
    expect(d.categoryIds).toEqual(["c1"]);
    expect(d.productIds).toEqual([]);
    expect(d.weekdays).toEqual([2]);
  });

  it("maps bundle items", () => {
    const b = toDomainBundle({
      id: "b1",
      name: "Komplet",
      price: 9500,
      active: true,
      startsAt: null,
      endsAt: null,
      items: [
        { productId: "p1", quantity: 1 },
        { productId: "p2", quantity: 1 },
      ],
    });
    expect(b.items).toHaveLength(2);
  });
});
