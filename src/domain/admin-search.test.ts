import { describe, expect, it } from "vitest";

import { diacriticVariants, phoneSearchDigits } from "./admin-search";

describe("diacriticVariants", () => {
  it("adds Bosnian spellings", () => {
    expect(diacriticVariants("Begic")).toEqual(["begic", "begič", "begić"]);
    expect(diacriticVariants("hodzic")).toContain("hodžić");
    expect(diacriticVariants("djuric")).toContain("đurić");
    expect(diacriticVariants("amra")).toEqual(["amra"]);
  });

  it("stays bounded and keeps the typed form", () => {
    const forms = diacriticVariants("cscscscscscszzz");
    expect(forms.length).toBeLessThanOrEqual(48);
    expect(forms[0]).toBe("cscscscscscszzz");
  });
});

describe("phoneSearchDigits", () => {
  it.each([
    ["062 555 123", "62555123"],
    ["+387 62 555", "38762555"],
    ["00387-62/555", "38762555"],
    ["555", "555"],
  ])("%s → %s", (query, digits) => {
    expect(phoneSearchDigits(query)).toBe(digits);
  });

  it("ignores text and short fragments", () => {
    expect(phoneSearchDigits("amra 62")).toBeNull();
    expect(phoneSearchDigits("06")).toBeNull();
    expect(phoneSearchDigits("")).toBeNull();
  });
});
