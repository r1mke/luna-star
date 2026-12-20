import { describe, expect, it } from "vitest";

import {
  DEFAULT_LISTING_QUERY,
  colorSlug,
  hasListingFilters,
  listingHref,
  listingSearchParams,
  parseListingQuery,
} from "./listing";

describe("parseListingQuery", () => {
  it("returns defaults for empty params", () => {
    expect(parseListingQuery({})).toEqual(DEFAULT_LISTING_QUERY);
  });

  it("parses every filter (repeated and comma-separated values, KM → feninga)", () => {
    expect(
      parseListingQuery({
        velicina: ["M", "L,XL"],
        boja: "puder-roza",
        cijena_od: "20",
        cijena_do: "60",
        akcija: "1",
        dostupno: "true",
        sortiraj: "cijena-rastuce",
        stranica: "3",
      }),
    ).toEqual({
      sizes: ["M", "L", "XL"],
      colors: ["puder-roza"],
      priceMin: 2000,
      priceMax: 6000,
      onSale: true,
      inStock: true,
      sort: "cijena-rastuce",
      page: 3,
    });
  });

  it("drops invalid values instead of failing", () => {
    const q = parseListingQuery({
      velicina: ["", "x".repeat(50), "M", "M"],
      boja: ["<script>", "Crna", "crna"],
      cijena_od: "-5",
      cijena_do: "abc",
      akcija: "maybe",
      sortiraj: "najjeftinije",
      stranica: "0",
    });
    expect(q).toEqual({ ...DEFAULT_LISTING_QUERY, sizes: ["M"], colors: ["crna"] });
    expect(parseListingQuery({ stranica: "1.5" }).page).toBe(1);
    expect(parseListingQuery({ stranica: "99999" }).page).toBe(1);
  });

  it("swaps a reversed price range", () => {
    const q = parseListingQuery({ cijena_od: "80", cijena_do: "10" });
    expect([q.priceMin, q.priceMax]).toEqual([1000, 8000]);
  });

  it("caps the number of values per filter", () => {
    const many = Array.from({ length: 40 }, (_, i) => `S${i}`);
    expect(parseListingQuery({ velicina: many }).sizes).toHaveLength(20);
  });
});

describe("listingSearchParams / listingHref", () => {
  it("omits defaults and round-trips through the parser", () => {
    const query = {
      ...DEFAULT_LISTING_QUERY,
      sizes: ["M", "L"],
      colors: ["crna"],
      priceMin: 1000,
      priceMax: 5000,
      onSale: true,
      sort: "cijena-opadajuce" as const,
      page: 2,
    };
    const params = listingSearchParams(query);
    expect(params.toString()).toBe(
      "velicina=M&velicina=L&boja=crna&cijena_od=10&cijena_do=50&akcija=1&sortiraj=cijena-opadajuce&stranica=2",
    );
    const raw: Record<string, string[]> = {};
    params.forEach((v, k) => (raw[k] = [...(raw[k] ?? []), v]));
    expect(parseListingQuery(raw)).toEqual(query);
  });

  it("has no query string for the default listing", () => {
    expect(listingHref("/novo", DEFAULT_LISTING_QUERY)).toBe("/novo");
    expect(listingHref("/novo", { page: 2 })).toBe("/novo?stranica=2");
  });
});

describe("hasListingFilters", () => {
  it("ignores sort and page", () => {
    expect(hasListingFilters({ ...DEFAULT_LISTING_QUERY, sort: "popularno", page: 4 })).toBe(false);
    expect(hasListingFilters({ ...DEFAULT_LISTING_QUERY, inStock: true })).toBe(true);
  });
});

describe("colorSlug", () => {
  it("transliterates Bosnian letters", () => {
    expect(colorSlug("Puder roza")).toBe("puder-roza");
    expect(colorSlug("Rđasta")).toBe("rdjasta");
    expect(colorSlug("Bež")).toBe("bez");
    expect(colorSlug("Narandžasta")).toBe("narandzasta");
    expect(colorSlug("  Kraljevsko   plava ")).toBe("kraljevsko-plava");
  });
});
