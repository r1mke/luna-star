import { describe, expect, it } from "vitest";

import {
  SLUG_PATTERN,
  buildSku,
  colorCode,
  productCode,
  sizeCode,
  slugify,
  uniqueSlug,
} from "./slug";

describe("slugify", () => {
  it.each([
    ["Džemper s đonom", "dzemper-s-djonom"],
    ["ČĆŠŽĐ", "ccszdj"],
    ["  Majica   –  100% pamuk! ", "majica-100-pamuk"],
    ["Crème brûlée", "creme-brulee"],
    ["???", ""],
  ])("%s → %s", (input, expected) => expect(slugify(input)).toBe(expected));

  it("cuts long text without a trailing dash", () => {
    const slug = slugify("a".repeat(139) + " bcd");
    expect(slug).toBe("a".repeat(139));
    expect(slug).toMatch(SLUG_PATTERN);
  });
});

describe("uniqueSlug", () => {
  it("keeps a free slug and numbers taken ones", () => {
    expect(uniqueSlug("majica", [])).toBe("majica");
    expect(uniqueSlug("majica", ["majica"])).toBe("majica-2");
    expect(uniqueSlug("majica", ["majica", "majica-2", "majica-3"])).toBe("majica-4");
  });
  it("never exceeds the limit", () => {
    const base = "a".repeat(140);
    expect(uniqueSlug(base, [base])).toBe(`${"a".repeat(138)}-2`);
  });
});

describe("SKU", () => {
  it("builds readable codes", () => {
    expect(productCode("Basic pamučna majica")).toBe("BASPAM");
    expect(productCode("!!!")).toBe("ART");
    expect(colorCode("Bijela")).toBe("BIJ");
    expect(colorCode("Baby plava")).not.toBe(colorCode("Baby roza"));
    expect(colorCode("-")).toBe("BOJ");
    expect(sizeCode("2–3 god.")).toBe("2-3");
    expect(sizeCode("0–3 mj.")).toBe("0-3M");
    expect(sizeCode("XL")).toBe("XL");
    expect(sizeCode("+")).toBe("V");
  });
  it("is unique and at most 40 characters", () => {
    const parts = { productName: "Torba", colorName: "Crna", sizeLabel: "UNI" };
    expect(buildSku(parts, [])).toBe("TOR-CRN-UNI");
    expect(buildSku(parts, ["TOR-CRN-UNI"])).toBe("TOR-CRN-UNI-2");
    expect(buildSku({ ...parts, sizeLabel: "X".repeat(60) }, []).length).toBeLessThanOrEqual(40);
  });
});
