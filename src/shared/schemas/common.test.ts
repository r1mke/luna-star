import { describe, expect, it } from "vitest";

import { LIMITS } from "@/shared/limits";
import { MESSAGES } from "@/shared/validation/messages";

import {
  emailSchema,
  noteSchema,
  normalizeBaPhone,
  personNameSchema,
  phoneBaSchema,
  settingSchema,
} from "./common";

const firstMessage = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues[0]?.message;

describe("phoneBaSchema", () => {
  it.each([
    ["062 888 929", "+38762888929"],
    ["062888929", "+38762888929"],
    ["062-888-929", "+38762888929"],
    ["062/888-929", "+38762888929"],
    ["+387 62 888 929", "+38762888929"],
    ["+38762888929", "+38762888929"],
    ["00387 62 888 929", "+38762888929"],
    ["+387 (0)62 888 929", "+38762888929"],
    ["060 123 4567", "+387601234567"],
    ["065 123 456", "+38765123456"],
    ["  061 234 567  ", "+38761234567"],
    ["033 123 456", "+38733123456"],
    ["032/456-789", "+38732456789"],
    ["+387 51 234 567", "+38751234567"],
    ["00387 35 123 456", "+38735123456"],
    ["049 123 456", "+38749123456"],
  ])("accepts %s and normalizes to %s", (input, expected) => {
    expect(phoneBaSchema.parse(input)).toBe(expected);
  });

  it.each([
    "062 888 92", // too short
    "062 888 929 123", // too long
    "62 888 929", // missing trunk 0 / country code
    "+385 91 234 5678", // Croatian number
    "071 123 456", // not a BiH mobile/landline range
    "021 123 456", // no 02x area code in BiH
    "06a 888 929", // letters
    "+387",
    "abc",
  ])("rejects %s with a Bosnian message", (input) => {
    const result = phoneBaSchema.safeParse(input);
    expect(result.success).toBe(false);
    expect(firstMessage(result)).toBe(MESSAGES.invalidPhone);
  });

  it("requires a value", () => {
    expect(firstMessage(phoneBaSchema.safeParse("   "))).toBe("Obavezno polje");
  });

  it("enforces PHONE_MAX before normalizing", () => {
    const long = "0".repeat(LIMITS.PHONE_MAX + 1);
    expect(firstMessage(phoneBaSchema.safeParse(long))).toBe(MESSAGES.maxChars(LIMITS.PHONE_MAX));
  });

  it("normalizeBaPhone returns null for invalid numbers", () => {
    expect(normalizeBaPhone("123")).toBeNull();
  });
});

describe("emailSchema", () => {
  it("trims and lower-cases", () => {
    expect(emailSchema.parse("  Kupac@Example.BA ")).toBe("kupac@example.ba");
  });

  it.each(["kupac@", "kupac.example.ba", "kupac@example", "a b@example.ba"])(
    "rejects %s",
    (input) => {
      expect(firstMessage(emailSchema.safeParse(input))).toBe("Neispravna e-mail adresa");
    },
  );

  it("requires a value", () => {
    expect(firstMessage(emailSchema.safeParse(""))).toBe("Obavezno polje");
  });

  it("enforces EMAIL_MAX", () => {
    const tooLong = `${"a".repeat(LIMITS.EMAIL_MAX)}@x.ba`;
    expect(firstMessage(emailSchema.safeParse(tooLong))).toBe("Najviše 254 znaka");
  });
});

describe("personNameSchema", () => {
  it.each(["Đulsa", "Ćamil Čaušević", "Ana-Marija", "O’Neil", "Šeherzada Žujo"])(
    "accepts %s",
    (input) => {
      expect(personNameSchema.parse(` ${input} `)).toBe(input);
    },
  );

  it.each(["123", "<script>", "-Ana"])("rejects %s", (input) => {
    expect(firstMessage(personNameSchema.safeParse(input))).toBe(MESSAGES.invalidName);
  });

  it("enforces PERSON_NAME_MAX", () => {
    expect(firstMessage(personNameSchema.safeParse("a".repeat(81)))).toBe("Najviše 80 znakova");
  });
});

describe("noteSchema", () => {
  it("turns empty input into undefined", () => {
    expect(noteSchema.parse("   ")).toBeUndefined();
    expect(noteSchema.parse(undefined)).toBeUndefined();
  });

  it("enforces NOTE_MAX", () => {
    expect(firstMessage(noteSchema.safeParse("x".repeat(LIMITS.NOTE_MAX + 1)))).toBe(
      "Najviše 500 znakova",
    );
  });
});

describe("settingSchema", () => {
  it("accepts a valid setting", () => {
    expect(settingSchema.parse({ key: "shipping.kakanj", value: "0" })).toEqual({
      key: "shipping.kakanj",
      value: "0",
    });
  });

  it("rejects keys longer than SETTING_KEY_MAX", () => {
    const result = settingSchema.safeParse({ key: "a".repeat(65), value: "" });
    expect(firstMessage(result)).toBe("Najviše 64 znaka");
  });

  it("rejects keys with invalid characters", () => {
    const result = settingSchema.safeParse({ key: "Shipping Kakanj", value: "" });
    expect(firstMessage(result)).toBe(MESSAGES.invalidSettingKey);
  });

  it("rejects values longer than SETTING_VALUE_MAX", () => {
    const result = settingSchema.safeParse({ key: "k", value: "v".repeat(2001) });
    expect(firstMessage(result)).toBe("Najviše 2000 znakova");
  });
});
