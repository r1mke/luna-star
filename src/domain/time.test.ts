import { describe, expect, it } from "vitest";

import { isWithinWindow, sarajevoDate, sarajevoDateTime, sarajevoWeekday } from "./time";

const d = (iso: string) => new Date(iso);

describe("sarajevoWeekday", () => {
  it.each([
    // Winter (CET, UTC+1)
    ["2026-12-21T12:00:00Z", 1], // Monday noon
    ["2026-12-21T22:59:00Z", 1], // Monday 23:59 local
    ["2026-12-21T23:00:00Z", 2], // Tuesday 00:00 local
    ["2026-12-21T23:30:00Z", 2], // Monday 23:30 UTC is Tuesday 00:30 local
    ["2026-12-27T12:00:00Z", 7], // Sunday
    // Summer (CEST, UTC+2)
    ["2026-06-15T21:30:00Z", 1], // Monday 23:30 local
    ["2026-06-15T21:59:59Z", 1],
    ["2026-06-15T22:00:00Z", 2], // Tuesday 00:00 local
    ["2026-06-15T23:30:00Z", 2],
  ] as const)("%s → %i", (iso, weekday) => {
    expect(sarajevoWeekday(d(iso))).toBe(weekday);
  });
});

describe("sarajevoDateTime around DST changes", () => {
  it("spring forward: 2026-03-29 01:00 UTC jumps from 01:59 CET to 03:00 CEST", () => {
    expect(sarajevoDateTime(d("2026-03-29T00:59:00Z"))).toMatchObject({ hour: 1, minute: 59 });
    expect(sarajevoDateTime(d("2026-03-29T01:00:00Z"))).toMatchObject({ hour: 3, minute: 0 });
  });

  it("fall back: 2026-10-25 01:00 UTC goes from 02:59 CEST back to 02:00 CET", () => {
    expect(sarajevoDateTime(d("2026-10-25T00:59:00Z"))).toMatchObject({ hour: 2, minute: 59 });
    expect(sarajevoDateTime(d("2026-10-25T01:00:00Z"))).toMatchObject({ hour: 2, minute: 0 });
  });

  it("local midnight on the DST days", () => {
    expect(sarajevoDate(d("2026-03-28T22:59:00Z"))).toBe("2026-03-28");
    expect(sarajevoDate(d("2026-03-28T23:00:00Z"))).toBe("2026-03-29"); // still CET
    expect(sarajevoDate(d("2026-10-24T21:59:00Z"))).toBe("2026-10-24");
    expect(sarajevoDate(d("2026-10-24T22:00:00Z"))).toBe("2026-10-25"); // still CEST
  });

  it("returns all components", () => {
    expect(sarajevoDateTime(d("2026-01-05T08:07:00Z"))).toEqual({
      year: 2026,
      month: 1,
      day: 5,
      hour: 9,
      minute: 7,
      weekday: 1,
    });
  });

  it("year boundary: 31 Dec 23:30 UTC is already 1 Jan locally", () => {
    expect(sarajevoDate(d("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
  });

  it("rejects invalid dates", () => {
    expect(() => sarajevoWeekday(new Date("nope"))).toThrow(RangeError);
  });
});

describe("isWithinWindow", () => {
  const start = d("2026-01-01T00:00:00Z");
  const end = d("2026-01-02T00:00:00Z");

  it("is half-open [start, end)", () => {
    expect(isWithinWindow(start, start, end)).toBe(true);
    expect(isWithinWindow(d("2025-12-31T23:59:59Z"), start, end)).toBe(false);
    expect(isWithinWindow(end, start, end)).toBe(false);
    expect(isWithinWindow(d("2026-01-01T23:59:59Z"), start, end)).toBe(true);
  });

  it("treats null bounds as open", () => {
    expect(isWithinWindow(d("1990-01-01T00:00:00Z"), null, end)).toBe(true);
    expect(isWithinWindow(d("2990-01-01T00:00:00Z"), start, null)).toBe(true);
    expect(isWithinWindow(d("2026-06-01T00:00:00Z"), null, null)).toBe(true);
  });
});
