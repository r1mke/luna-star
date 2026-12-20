import { describe, expect, it } from "vitest";

import {
  SEARCH_MAX_TOKENS,
  articlesWord,
  foldSearchText,
  searchTokens,
  toPrefixTsQuery,
} from "./search-text";

describe("foldSearchText", () => {
  it("folds Bosnian diacritics", () => {
    expect(foldSearchText("Pleteni DŽEMPER")).toBe("pleteni dzemper");
    expect(foldSearchText("čokolada ćevap šal žuta")).toBe("cokolada cevap sal zuta");
    expect(foldSearchText("Đon rđasta")).toBe("djon rdjasta");
  });
  it("turns punctuation into separators", () => {
    expect(foldSearchText("  majica, (bijela)!  ")).toBe("majica bijela");
    expect(foldSearchText('\'; DROP TABLE "Product"; --')).toBe("drop table product");
  });
});

describe("searchTokens", () => {
  it("deduplicates and limits tokens", () => {
    expect(searchTokens("majica Majica MAJICA")).toEqual(["majica"]);
    expect(searchTokens("a b c d e f g h i j k l").length).toBeLessThanOrEqual(SEARCH_MAX_TOKENS);
  });
  it("drops one-letter tokens unless nothing else is left", () => {
    expect(searchTokens("majica s kapuljacom")).toEqual(["majica", "kapuljacom"]);
    expect(searchTokens("s")).toEqual(["s"]);
  });
  it("is empty for punctuation-only input", () => {
    expect(searchTokens(" %%% ")).toEqual([]);
  });
});

describe("toPrefixTsQuery", () => {
  it("builds an AND of prefix terms", () => {
    expect(toPrefixTsQuery(["dukse", "kap"])).toBe("dukse:* & kap:*");
  });
  it("returns null when there is nothing to search", () => {
    expect(toPrefixTsQuery([])).toBeNull();
  });
  it("never lets tsquery operators through", () => {
    expect(toPrefixTsQuery(["a|b", "c:*", "!d", "ok"])).toBe("ok:*");
  });
});

describe("articlesWord", () => {
  it("uses the Bosnian plural forms", () => {
    expect([1, 21, 2, 4, 23, 5, 11, 12, 14, 0, 101].map(articlesWord)).toEqual([
      "artikal",
      "artikal",
      "artikla",
      "artikla",
      "artikla",
      "artikala",
      "artikala",
      "artikala",
      "artikala",
      "artikala",
      "artikal",
    ]);
  });
});
