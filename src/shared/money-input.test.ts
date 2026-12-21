import { describe, expect, it } from "vitest";

import { kmInputValue, parseKM } from "./money-input";

describe("parseKM", () => {
  it.each([
    ["10", 1000],
    ["10,5", 1050],
    ["10,50", 1050],
    ["10.05", 1005],
    ["0", 0],
    [" 39,90 KM ", 3990],
    ["1.234,50", 123450],
  ])("%s → %i", (text, feninga) => {
    expect(parseKM(text)).toBe(feninga);
  });

  it.each(["", "abc", "-5", "1.234", "10,555", "1,2,3", "1e3", "12.34,50"])(
    "rejects %j",
    (text) => {
      expect(parseKM(text)).toBeNull();
    },
  );

  it("round-trips the field value", () => {
    for (const amount of [0, 5, 1000, 123456]) expect(parseKM(kmInputValue(amount))).toBe(amount);
  });
});
