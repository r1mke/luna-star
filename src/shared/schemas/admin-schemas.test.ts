import { describe, expect, it } from "vitest";

import type { z } from "@/shared/validation/messages";

import { issuesByPath } from "./admin-common";
import { colorFormSchema } from "./category-admin";
import { bannedWordSchema, bundleFormSchema, discountFormSchema } from "./discount-admin";
import { safeHrefSchema, safeImageUrlSchema } from "./homepage";
import { renameCategorySlug, sectionFormSchema, stripEmpty } from "./homepage-admin";
import {
  parseProductListQuery,
  productFormSchema,
  productListHref,
  stockChangesSchema,
} from "./product-admin";

const errors = (schema: z.ZodType, value: unknown): Record<string, string> => {
  const result = schema.safeParse(value);
  return result.success ? {} : issuesByPath(result.error);
};

describe("links", () => {
  it.each(["/akcija", "/", "/kategorija/zene?boja=crna#x", "https://example.com/a?b=c"])(
    "accepts %s",
    (v) => expect(safeHrefSchema.safeParse(v).success).toBe(true),
  );
  it.each([
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    " javascript:alert(1)",
    "data:text/html,x",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "http://example.com",
    "https://",
    "akcija",
  ])("rejects %s", (v) => expect(safeHrefSchema.safeParse(v).success).toBe(false));

  it.each([
    ["/api/uploads/a.jpg", true],
    ["https://res.cloudinary.com/x/a.jpg", true],
    ["https://res.cloudinary.com.evil/a.jpg", false],
    ["https://example.com/a.jpg", false],
  ])("image %s → %s", (v, ok) => expect(safeImageUrlSchema.safeParse(v).success).toBe(ok));
});

describe("product form", () => {
  const valid = {
    name: " Majica ",
    slug: "",
    description: "",
    categoryId: "c1",
    sizeSystemId: "s1",
    price: "39,90",
    isFeatured: false,
    isNew: true,
    composition: " ",
    careInstructions: "",
    seoTitle: "",
    seoDescription: "",
  };
  it("converts the price to feninga and empty texts to null", () => {
    expect(productFormSchema.parse(valid)).toMatchObject({
      name: "Majica",
      slug: null,
      price: 3990,
      composition: null,
    });
  });
  it("reports Bosnian messages per field", () => {
    expect(
      errors(productFormSchema, { ...valid, name: "", price: "x", slug: "Žene!", categoryId: "" }),
    ).toEqual({
      name: "Obavezno polje",
      price: "Unesite iznos u KM, npr. 39,90",
      slug: "Samo mala slova bez kvačica, brojevi i crtice (npr. zimska-jakna)",
      categoryId: "Odaberite jednu od ponuđenih opcija",
    });
    expect(errors(productFormSchema, { ...valid, price: "0" }).price).toMatch(/između/);
    expect(errors(productFormSchema, { ...valid, price: "" }).price).toBe("Obavezno polje");
  });
  it("accepts stock changes only as non-zero deltas for distinct variants", () => {
    const parse = (...changes: unknown[]) =>
      stockChangesSchema.safeParse({ productId: "p", note: "", changes }).success;
    expect(parse({ variantId: "a", delta: -2 })).toBe(true);
    expect(parse({ variantId: "a", delta: 0 })).toBe(false);
    expect(parse({ variantId: "a", delta: 1.5 })).toBe(false);
    expect(parse({ variantId: "a", stock: 5 })).toBe(false);
    expect(parse({ variantId: "a", delta: 1 }, { variantId: "a", delta: 1 })).toBe(false);
  });
});

describe("product list URL", () => {
  it("round-trips and ignores invalid values", () => {
    const query = parseProductListQuery({
      q: " bluza ",
      status: "DRAFT",
      kategorija: "abc",
      zaliha: "niska",
      stranica: "3",
    });
    expect(query).toEqual({
      q: "bluza",
      status: "DRAFT",
      categoryId: "abc",
      lowStock: true,
      page: 3,
    });
    expect(productListHref(query)).toBe(
      "/admin/proizvodi?q=bluza&status=DRAFT&kategorija=abc&zaliha=niska&stranica=3",
    );
    expect(
      parseProductListQuery({ status: "X", kategorija: "<b>", stranica: "-1", q: ["a", "b"] }),
    ).toEqual({ q: "a", status: null, categoryId: null, lowStock: false, page: 1 });
    expect(productListHref({})).toBe("/admin/proizvodi");
  });
});

describe("discount form", () => {
  const valid = {
    label: "Akcija",
    kind: "CAMPAIGN",
    valueType: "PERCENT",
    value: "20",
    scope: "ALL",
    categoryIds: ["c"],
    productIds: ["p"],
    startsAt: "2026-12-25T00:00",
    endsAt: "",
    weekdays: [2],
    active: true,
  };
  it("reads the period in Sarajevo time and drops fields that do not apply", () => {
    expect(discountFormSchema.parse(valid)).toMatchObject({
      value: 20,
      startsAt: new Date("2026-12-24T23:00:00Z"),
      endsAt: null,
      weekdays: [],
      categoryIds: [],
      productIds: [],
    });
  });
  it("reads a fixed amount in KM", () => {
    const fixed = { ...valid, valueType: "FIXED", value: "5,50" };
    expect(discountFormSchema.parse(fixed).value).toBe(550);
  });
  it.each([
    ["value", { value: "0" }],
    ["value", { value: "91" }],
    ["value", { value: "12,5" }],
    ["value", { valueType: "FIXED", value: "abc" }],
    ["weekdays", { kind: "WEEKLY", weekdays: [] }],
    ["categoryIds", { scope: "CATEGORIES", categoryIds: [] }],
    ["productIds", { scope: "PRODUCTS", productIds: [] }],
    ["endsAt", { endsAt: "2026-12-24T00:00" }],
    ["startsAt", { startsAt: "sutra" }],
  ])("rejects a bad %s: %o", (field, over) => {
    expect(Object.keys(errors(discountFormSchema, { ...valid, ...over }))).toEqual([field]);
  });
});

describe("bundle, colour and banned word", () => {
  it("needs two different products", () => {
    const bundle = {
      name: "K",
      slug: "",
      description: "",
      price: "10",
      imageUrl: "",
      active: true,
      startsAt: "",
      endsAt: "",
    };
    const items = (...ids: string[]) => ids.map((productId) => ({ productId, quantity: 1 }));
    expect(errors(bundleFormSchema, { ...bundle, items: items("a", "b") })).toEqual({});
    expect(errors(bundleFormSchema, { ...bundle, items: items("a") }).items).toMatch(/bar 2/);
    expect(errors(bundleFormSchema, { ...bundle, items: items("a", "a") }).items).toMatch(/Isti/);
  });
  it("normalizes hex and words", () => {
    expect(colorFormSchema.parse({ name: "Bež", hex: "#cdb894" }).hex).toBe("#CDB894");
    expect(colorFormSchema.safeParse({ name: "Bež", hex: "red" }).success).toBe(false);
    expect(bannedWordSchema.parse({ word: "  Louis   VUITTON " }).word).toBe("louis vuitton");
    expect(bannedWordSchema.safeParse({ word: "--" }).success).toBe(false);
  });
});

describe("homepage sections", () => {
  const base = { title: "", enabled: true, startsAt: "", endsAt: "", discountId: "d1" };
  it("treats empty optional fields as absent and keeps the discount only on banners", () => {
    const banner = sectionFormSchema.parse({
      ...base,
      type: "PROMO_BANNER",
      config: { text: "Popust", eyebrow: "", ctaHref: "" },
    });
    expect(banner).toMatchObject({ discountId: "d1", title: null, config: { text: "Popust" } });
    const bundles = sectionFormSchema.parse({ ...base, type: "BUNDLES", config: { limit: 2 } });
    expect(bundles.discountId).toBeNull();
  });
  it("points at the invalid field and refuses unsafe links", () => {
    expect(
      errors(sectionFormSchema, {
        ...base,
        type: "HERO",
        config: { slides: [{ title: "", imageDesktop: "/a.jpg", ctaHref: "javascript:x" }] },
      }),
    ).toEqual({
      "config.slides.0.title": "Obavezno polje",
      "config.slides.0.ctaHref": "Link mora početi sa / ili https://",
    });
  });
  it("strips empty strings deeply", () => {
    expect(stripEmpty({ a: " ", b: [{ c: "", d: 1 }], e: null })).toEqual({
      b: [{ d: 1 }],
      e: null,
    });
  });
  it("follows a renamed category", () => {
    expect(renameCategorySlug({ categorySlugs: ["a", "b"] }, "a", "x")).toEqual({
      categorySlugs: ["x", "b"],
    });
    expect(renameCategorySlug({ source: "category", categorySlug: "a" }, "a", "x")).toEqual({
      source: "category",
      categorySlug: "x",
    });
    const same = { limit: 3 };
    expect(renameCategorySlug(same, "a", "x")).toBe(same);
  });
});
