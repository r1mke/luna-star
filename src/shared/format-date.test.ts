import { describe, expect, it } from "vitest";

import { formatDate, formatDateTime } from "./format-date";

describe("date formatting", () => {
  it("uses Sarajevo time, across midnight and DST", () => {
    expect(formatDate(new Date("2026-12-31T23:30:00Z"))).toBe("1. 1. 2027.");
    expect(formatDateTime(new Date("2026-12-05T08:05:00Z"))).toBe("5. 12. 2026. u 09:05");
    expect(formatDateTime(new Date("2026-07-05T08:05:00Z"))).toBe("5. 7. 2026. u 10:05");
  });
});
