import { describe, expect, it } from "vitest";

import { parseKM, toKMInput } from "./km-input";

describe("parseKM", () => {
  it.each([
    ["39,90", 3990],
    ["39.9", 3990],
    ["39", 3900],
    ["0,01", 1],
    [" 1.234,50 KM", 123450],
    ["1.234", 123400],
    ["19,99", 1999],
  ])("%s → %i", (input, expected) => expect(parseKM(input)).toBe(expected));

  it.each(["", "abc", "-5", "1,234", "12.34.5", "1e3", "39,9,0", "99999999999999999"])(
    "rejects %s",
    (input) => expect(parseKM(input)).toBeNull(),
  );

  it("round-trips", () => {
    expect(toKMInput(3990)).toBe("39,90");
    expect(parseKM(toKMInput(1005))).toBe(1005);
  });
});
