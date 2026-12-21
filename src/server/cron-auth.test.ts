import { expect, it } from "vitest";

import { isCronAuthorized } from "./cron-auth";

const SECRET = "s".repeat(32);

it("accepts only the exact bearer token", () => {
  expect(isCronAuthorized(`Bearer ${SECRET}`, SECRET)).toBe(true);
  for (const header of [null, "", SECRET, `Bearer ${SECRET}x`, "Bearer ", "Bearer undefined"]) {
    expect(isCronAuthorized(header, SECRET)).toBe(false);
  }
});

it("lets nobody in without a configured secret", () => {
  expect(isCronAuthorized("Bearer undefined", undefined)).toBe(false);
  expect(isCronAuthorized("Bearer ", "")).toBe(false);
});
