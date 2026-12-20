import { describe, expect, it } from "vitest";

import { DomainError, isDomainError } from "./errors";
import {
  applyFixed,
  applyPercent,
  assertAmount,
  assertQuantity,
  lineAmount,
  percentOff,
  sumAmounts,
} from "./money";

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return isDomainError(error) ? error.code : "NOT_DOMAIN_ERROR";
  }
  return undefined;
}

describe("applyPercent", () => {
  it.each([
    [3990, 30, 2790], // 27,93 → 27,90
    [3990, 50, 2000], // 19,95 → 20,00 (half rounds up)
    [3990, 10, 3590], // 35,91 → 35,90
    [10000, 25, 7500],
    [4990, 20, 3990], // 39,92 → 39,90
    [2995, 10, 2700], // 26,955 → 27,00
    [1999, 1, 1980], // 19,7901 → 19,80
    [100, 90, 10],
    [0, 50, 0],
  ])("%i −%i%% = %i", (price, percent, expected) => {
    expect(applyPercent(price, percent)).toBe(expected);
  });

  it("always returns a multiple of 10", () => {
    for (let price = 0; price < 2000; price += 7) {
      for (const percent of [1, 15, 33, 50, 77, 90]) {
        expect(applyPercent(price, percent) % 10).toBe(0);
      }
    }
  });

  it.each([0, 91, 100, -5, 12.5, Number.NaN])("rejects percent %s", (percent) => {
    expect(codeOf(() => applyPercent(1000, percent))).toBe("INVALID_PERCENT");
  });

  it.each([-1, 10.5, Number.NaN, Number.POSITIVE_INFINITY])("rejects price %s", (price) => {
    expect(codeOf(() => applyPercent(price, 10))).toBe("INVALID_AMOUNT");
  });
});

describe("applyFixed", () => {
  it("subtracts the amount", () => {
    expect(applyFixed(3990, 1000)).toBe(2990);
  });

  it("clamps at 0", () => {
    expect(applyFixed(500, 1000)).toBe(0);
    expect(applyFixed(500, 500)).toBe(0);
  });

  it.each([0, -1, 1.5])("rejects amount %s", (amount) => {
    expect(codeOf(() => applyFixed(1000, amount))).toBe("INVALID_AMOUNT");
  });

  it("rejects an invalid price", () => {
    expect(codeOf(() => applyFixed(-1, 100))).toBe("INVALID_AMOUNT");
  });
});

describe("helpers", () => {
  it("sumAmounts", () => {
    expect(sumAmounts([])).toBe(0);
    expect(sumAmounts([100, 250, 0])).toBe(350);
    expect(codeOf(() => sumAmounts([100, 1.5]))).toBe("INVALID_AMOUNT");
  });

  it("lineAmount", () => {
    expect(lineAmount(3990, 3)).toBe(11970);
    expect(lineAmount(3990, 0)).toBe(0);
    expect(codeOf(() => lineAmount(3990, -1))).toBe("INVALID_AMOUNT");
    expect(codeOf(() => lineAmount(39.9, 1))).toBe("INVALID_AMOUNT");
  });

  it("assertQuantity", () => {
    expect(() => assertQuantity(1)).not.toThrow();
    expect(codeOf(() => assertQuantity(0))).toBe("INVALID_QUANTITY");
    expect(codeOf(() => assertQuantity(2.5))).toBe("INVALID_QUANTITY");
  });

  it("assertAmount accepts 0 and includes the name in the message", () => {
    expect(() => assertAmount(0)).not.toThrow();
    expect(() => assertAmount(-1, "price")).toThrow(/price/);
  });

  it("percentOff", () => {
    expect(percentOff(3990, 2790)).toBe(30);
    expect(percentOff(3990, 3990)).toBe(0);
    expect(percentOff(0, 0)).toBe(0);
    expect(percentOff(1000, 1200)).toBe(0);
    expect(percentOff(3000, 2000)).toBe(33);
  });
});

describe("DomainError", () => {
  it("carries a code and defaults the message to it", () => {
    const error = new DomainError("SOME_CODE");
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("DomainError");
    expect(error.code).toBe("SOME_CODE");
    expect(error.message).toBe("SOME_CODE");
    expect(isDomainError(error)).toBe(true);
    expect(isDomainError(new Error("x"))).toBe(false);
  });
});
