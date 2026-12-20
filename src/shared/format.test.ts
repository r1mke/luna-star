import { describe, expect, it } from "vitest";

import { formatKM } from "./format";

describe("formatKM", () => {
  it.each([
    [0, "0,00 KM"],
    [5, "0,05 KM"],
    [99, "0,99 KM"],
    [100, "1,00 KM"],
    [3990, "39,90 KM"],
    [100000, "1.000,00 KM"],
    [123450, "1.234,50 KM"],
    [123456789, "1.234.567,89 KM"],
    [-1250, "-12,50 KM"],
  ])("formats %i feninga as %s", (input, expected) => {
    expect(formatKM(input)).toBe(expected);
  });

  it.each([39.9, Number.NaN, Number.POSITIVE_INFINITY])("rejects non-integer input %s", (input) => {
    expect(() => formatKM(input)).toThrow(RangeError);
  });
});
