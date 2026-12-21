import { describe, expect, it } from "vitest";

import { bannedWordHits, describeBannedWords, findBannedWords } from "./banned-words";

const WORDS = ["gucci", "lv", "louis vuitton", "žuži"];

describe("findBannedWords", () => {
  it.each([
    ["Torba GUCCI crna", ["gucci"]],
    ["torba (Gučći)", ["gucci"]],
    ["Louis-Vuitton novčanik", ["louis vuitton"]],
    ["louis   vuitton", ["louis vuitton"]],
    ["LV torba", ["lv"]],
    ["Zuzi haljina", ["žuži"]],
    ["gucci gucci LV", ["gucci", "lv"]],
  ])("finds in %s", (text, expected) => expect(findBannedWords(text, WORDS)).toEqual(expected));

  it.each(["", "Svilvana bluza", "guccika", "louis i vuitton", "Haljina"])(
    "respects word boundaries: %s",
    (text) => expect(findBannedWords(text, WORDS)).toEqual([]),
  );

  it("ignores list entries without letters or digits", () => {
    expect(findBannedWords("bilo šta", ["--", ""])).toEqual([]);
  });
});

describe("bannedWordHits", () => {
  it("reports the field of every hit", () => {
    const hits = bannedWordHits(
      {
        name: "Gucci torba",
        slug: "gucci-torba",
        description: "kao LV",
        seoTitle: null,
        imageAlts: ["crna", "gucci kopča", "gucci"],
      },
      WORDS,
    );
    expect(hits).toEqual([
      { field: "name", word: "gucci" },
      { field: "slug", word: "gucci" },
      { field: "description", word: "lv" },
      { field: "imageAlts", word: "gucci" },
    ]);
    expect(describeBannedWords(hits)).toBe(
      "„gucci” (naziv, adresa stranice, opis fotografije), „lv” (opis)",
    );
  });

  it("does not join words across images", () => {
    expect(bannedWordHits({ name: "x", imageAlts: ["louis", "vuitton"] }, WORDS)).toEqual([]);
  });
});
