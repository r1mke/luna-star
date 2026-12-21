import { describe, expect, it } from "vitest";

import { fromSarajevoLocal, toSarajevoLocal } from "./local-time";

describe("Sarajevo local time", () => {
  it.each([
    ["2026-12-25T00:00", "2026-12-24T23:00:00.000Z"], // winter, UTC+1
    ["2026-07-01T09:30", "2026-07-01T07:30:00.000Z"], // summer, UTC+2
    ["2026-03-29T01:59", "2026-03-29T00:59:00.000Z"], // just before the spring change
    ["2026-03-29T03:00", "2026-03-29T01:00:00.000Z"], // just after
    ["2026-10-25T02:30", "2026-10-25T00:30:00.000Z"], // occurs twice: the first one
    ["2026-10-25T03:00", "2026-10-25T02:00:00.000Z"],
  ])("%s ↔ %s", (local, iso) => {
    expect(fromSarajevoLocal(local)?.toISOString()).toBe(iso);
    expect(toSarajevoLocal(new Date(iso))).toBe(local);
  });

  it("moves a skipped spring time one hour forward", () => {
    const date = fromSarajevoLocal("2026-03-29T02:30");
    expect(date && toSarajevoLocal(date)).toBe("2026-03-29T03:30");
  });

  it.each(["", "2026-02-30T10:00", "2026-13-01T10:00", "2026-01-01T24:00", "2026-01-01", "x"])(
    "rejects %s",
    (value) => expect(fromSarajevoLocal(value)).toBeNull(),
  );
});
