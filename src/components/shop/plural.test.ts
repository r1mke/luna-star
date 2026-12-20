import { describe, expect, it } from "vitest";

import { articlesWord } from "./plural";

describe("articlesWord", () => {
  it.each([
    [1, "artikal"],
    [2, "artikla"],
    [4, "artikla"],
    [5, "artikala"],
    [11, "artikala"],
    [12, "artikala"],
    [21, "artikal"],
    [22, "artikla"],
    [0, "artikala"],
  ])("%i → %s", (n, word) => expect(articlesWord(n)).toBe(word));
});
