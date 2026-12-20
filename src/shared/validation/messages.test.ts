import { describe, expect, it } from "vitest";

import { charactersWord, MESSAGES, z } from "./messages";

const messageOf = (schema: z.ZodType, input: unknown) =>
  schema.safeParse(input).error?.issues[0]?.message;

describe("Bosnian zod messages", () => {
  it("required: missing value", () => {
    expect(messageOf(z.object({ a: z.string() }), {})).toBe("Obavezno polje");
  });

  it("required: empty string with min(1)", () => {
    expect(messageOf(z.string().min(1), "")).toBe("Obavezno polje");
  });

  it("min / max characters", () => {
    expect(messageOf(z.string().min(8), "abc")).toBe("Najmanje 8 znakova");
    expect(messageOf(z.string().max(3), "abcd")).toBe("Najviše 3 znaka");
    expect(messageOf(z.string().max(21), "a".repeat(22))).toBe("Najviše 21 znak");
  });

  it("e-mail format", () => {
    expect(messageOf(z.email(), "nije-email")).toBe("Neispravna e-mail adresa");
  });

  it("numbers", () => {
    expect(messageOf(z.number(), "x")).toBe(MESSAGES.invalidNumber);
    expect(messageOf(z.number().max(10), 11)).toBe("Najviše 10");
    expect(messageOf(z.number().min(1), 0)).toBe("Najmanje 1");
  });

  it("enum", () => {
    expect(messageOf(z.enum(["a", "b"]), "c")).toBe(MESSAGES.invalidOption);
  });

  it("schema-level messages still win", () => {
    expect(messageOf(z.string().min(1, { error: "Unesite ulicu" }), "")).toBe("Unesite ulicu");
  });

  it.each([
    [1, "znak"],
    [2, "znaka"],
    [4, "znaka"],
    [5, "znakova"],
    [11, "znakova"],
    [12, "znakova"],
    [21, "znak"],
    [22, "znaka"],
    [64, "znaka"],
    [80, "znakova"],
    [111, "znakova"],
  ])("plural for %i is %s", (n, word) => {
    expect(charactersWord(n)).toBe(word);
  });
});
