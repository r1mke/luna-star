import { describe, expect, it } from "vitest";

import {
  filterByPrice,
  paginate,
  paginationWindow,
  sizeRangeLabel,
  sortListing,
  type ListingItem,
} from "./listing-filters";

const item = (
  id: string,
  finalPrice: number,
  publishedAt: number,
  isFeatured = false,
): ListingItem => ({
  id,
  finalPrice,
  publishedAt,
  isFeatured,
});

const items = [
  item("a", 3990, 100),
  item("b", 1990, 300),
  item("c", 5490, 200, true),
  item("d", 1990, 400),
];

describe("filterByPrice", () => {
  it("is inclusive and open-ended", () => {
    expect(filterByPrice(items, 1990, 3990).map((i) => i.id)).toEqual(["a", "b", "d"]);
    expect(filterByPrice(items, null, 1990).map((i) => i.id)).toEqual(["b", "d"]);
    expect(filterByPrice(items, 5000, null).map((i) => i.id)).toEqual(["c"]);
    expect(filterByPrice(items, null, null)).toHaveLength(4);
  });
});

describe("sortListing", () => {
  it("novo: newest first", () => {
    expect(sortListing(items, "novo").map((i) => i.id)).toEqual(["d", "b", "c", "a"]);
  });

  it("price ascending/descending; ties newest first", () => {
    expect(sortListing(items, "cijena-rastuce").map((i) => i.id)).toEqual(["d", "b", "a", "c"]);
    expect(sortListing(items, "cijena-opadajuce").map((i) => i.id)).toEqual(["c", "a", "d", "b"]);
  });

  it("relevantno keeps the given (search rank) order", () => {
    expect(sortListing(items, "relevantno").map((i) => i.id)).toEqual(items.map((i) => i.id));
  });

  it("popularno: featured first, then newest", () => {
    expect(sortListing(items, "popularno").map((i) => i.id)).toEqual(["c", "d", "b", "a"]);
  });

  it("ties on everything fall back to id and do not mutate the input", () => {
    const same = [item("y", 100, 1), item("x", 100, 1)];
    expect(sortListing(same, "novo").map((i) => i.id)).toEqual(["x", "y"]);
    expect(sortListing([item("x", 100, 1), item("y", 100, 1)], "novo").map((i) => i.id)).toEqual([
      "x",
      "y",
    ]);
    expect(same.map((i) => i.id)).toEqual(["y", "x"]);
  });
});

describe("paginate", () => {
  const list = Array.from({ length: 50 }, (_, i) => i);

  it("slices pages of the given size", () => {
    const p = paginate(list, 2, 24);
    expect(p.items[0]).toBe(24);
    expect(p.items).toHaveLength(24);
    expect(p).toMatchObject({ page: 2, pageCount: 3, total: 50, pageSize: 24 });
    expect(paginate(list, 3, 24).items).toEqual([48, 49]);
  });

  it("clamps out-of-range pages", () => {
    expect(paginate(list, 99, 24).page).toBe(3);
    expect(paginate(list, 0, 24).page).toBe(1);
    expect(paginate(list, Number.NaN, 24).page).toBe(1);
  });

  it("an empty list has one empty page", () => {
    expect(paginate([], 5, 24)).toMatchObject({ items: [], page: 1, pageCount: 1, total: 0 });
  });
});

describe("paginationWindow", () => {
  it("shows first, last, neighbours and gaps", () => {
    expect(paginationWindow(6, 10)).toEqual([1, null, 5, 6, 7, null, 10]);
    expect(paginationWindow(1, 3)).toEqual([1, 2, 3]);
    expect(paginationWindow(1, 1)).toEqual([1]);
  });

  it("replaces a one-page gap with the page itself", () => {
    expect(paginationWindow(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(paginationWindow(1, 6)).toEqual([1, 2, null, 6]);
  });
});

describe("sizeRangeLabel", () => {
  it("formats first–last", () => {
    expect(sizeRangeLabel([])).toBe("");
    expect(sizeRangeLabel(["M"])).toBe("M");
    expect(sizeRangeLabel(["S", "M", "XL"])).toBe("S–XL");
  });
});
