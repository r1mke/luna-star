import { describe, expect, it } from "vitest";

import { LIMITS } from "@/shared/limits";

import { formatOrderNumber } from "./order-number-format";

describe("formatOrderNumber", () => {
  it("pads to six digits", () => {
    expect(formatOrderNumber(1)).toBe("MS-000001");
    expect(formatOrderNumber(BigInt(123456))).toBe("MS-123456");
  });

  it("grows past six digits instead of wrapping", () => {
    expect(formatOrderNumber(1234567)).toBe("MS-1234567");
  });

  it("fits the Order.number column for any realistic count", () => {
    expect(formatOrderNumber(BigInt("9999999999")).length).toBeLessThanOrEqual(
      LIMITS.ORDER_NUMBER_MAX,
    );
  });

  it("rejects non-positive values", () => {
    expect(() => formatOrderNumber(0)).toThrow(RangeError);
  });
});
