import { describe, expect, it } from "vitest";

import {
  addDays,
  daysInRange,
  isCalendarDay,
  sarajevoDayRange,
  sarajevoDayStart,
} from "./day-range";

describe("isCalendarDay", () => {
  it("accepts real days only", () => {
    expect(isCalendarDay("2028-02-29")).toBe(true);
    for (const bad of ["2026-02-29", "2026-13-01", "26-01-01", "2026-1-1", "", "1999-12-31"]) {
      expect(isCalendarDay(bad), bad).toBe(false);
    }
  });
});

describe("addDays / daysInRange", () => {
  it("crosses months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysInRange("2026-12-01", "2026-12-31")).toBe(31);
    expect(daysInRange("2026-12-02", "2026-12-01")).toBe(0);
  });

  it("rejects garbage", () => {
    expect(() => addDays("danas", 1)).toThrow(/calendar day/);
  });
});

describe("sarajevoDayStart", () => {
  it("is UTC+1 in winter and UTC+2 in summer", () => {
    expect(sarajevoDayStart("2026-12-21").toISOString()).toBe("2026-12-20T23:00:00.000Z");
    expect(sarajevoDayStart("2026-07-01").toISOString()).toBe("2026-06-30T22:00:00.000Z");
  });

  it("handles the days around both DST changes", () => {
    // 29.3.2026. 02:00 → 03:00 and 25.10.2026. 03:00 → 02:00
    expect(sarajevoDayStart("2026-03-29").toISOString()).toBe("2026-03-28T23:00:00.000Z");
    expect(sarajevoDayStart("2026-03-30").toISOString()).toBe("2026-03-29T22:00:00.000Z");
    expect(sarajevoDayStart("2026-10-25").toISOString()).toBe("2026-10-24T22:00:00.000Z");
    expect(sarajevoDayStart("2026-10-26").toISOString()).toBe("2026-10-25T23:00:00.000Z");
  });
});

describe("sarajevoDayRange", () => {
  it("covers both days, end exclusive", () => {
    const { gte, lt } = sarajevoDayRange("2026-10-25", "2026-10-25");
    expect(lt.getTime() - gte.getTime()).toBe(25 * 3_600_000);
  });

  it("rejects a reversed range", () => {
    expect(() => sarajevoDayRange("2026-10-26", "2026-10-25")).toThrow(/after/);
  });
});
