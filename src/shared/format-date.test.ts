import { expect, it } from "vitest";

import { formatDate, formatDateTime, formatDay } from "./format-date";

it("formats in the Sarajevo time zone", () => {
  const date = new Date("2026-12-31T23:05:00Z");
  expect(formatDate(date)).toBe("01.01.2027.");
  expect(formatDateTime(date)).toBe("01.01.2027. 00:05");
  // Summer time.
  expect(formatDateTime(new Date("2026-07-05T08:05:00Z"))).toBe("05.07.2026. 10:05");
  expect(formatDay("2026-12-01")).toBe("01.12.2026.");
  expect(formatDay("2026-12")).toBe("12.2026.");
});
