import { describe, expect, it } from "vitest";

import { LIMITS } from "@/shared/limits";
import { MESSAGES } from "@/shared/validation/messages";

import {
  CHECKOUT_MESSAGES,
  checkoutFormSchema,
  isHoneypotFilled,
  placeOrderSchema,
  priceCartRequestSchema,
} from "./checkout";

const valid = {
  fullName: "Amra Hodžić",
  email: "  Amra.Test@Example.COM ",
  phone: "062 888 929",
  street: "Branilaca bb",
  cityId: "city_1",
  note: "",
  acceptTerms: true,
  createAccount: false,
  hp: "",
};

const lines = [{ variantId: "v1", quantity: 2 }];

const messagesByField = (result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) => {
  // First message per field (what the form shows).
  const out: Record<string, string> = {};
  for (const i of result.error?.issues ?? []) out[String(i.path[0])] ??= i.message;
  return out;
};

describe("checkoutFormSchema", () => {
  it("accepts valid data, lower-cases the e-mail and normalizes the phone", () => {
    const out = checkoutFormSchema.parse(valid);
    expect(out.email).toBe("amra.test@example.com");
    expect(out.phone).toBe("+38762888929");
    expect(out.note).toBeUndefined();
    expect(out.createAccount).toBe(false);
  });

  it("defaults createAccount to false", () => {
    const rest: Partial<typeof valid> = { ...valid };
    delete rest.createAccount;
    expect(checkoutFormSchema.parse(rest).createAccount).toBe(false);
  });

  it("reports Bosnian messages for every required field", () => {
    const result = checkoutFormSchema.safeParse({
      ...valid,
      fullName: "",
      email: "",
      phone: "",
      street: "  ",
      cityId: "",
      acceptTerms: false,
    });
    expect(result.success).toBe(false);
    expect(messagesByField(result)).toEqual({
      fullName: MESSAGES.required,
      email: MESSAGES.required,
      phone: MESSAGES.required,
      street: MESSAGES.required,
      cityId: CHECKOUT_MESSAGES.cityRequired,
      acceptTerms: CHECKOUT_MESSAGES.termsRequired,
    });
  });

  it.each([
    ["email", "amra@", MESSAGES.invalidEmail],
    ["phone", "12345", MESSAGES.invalidPhone],
    ["fullName", "Amra <script>", MESSAGES.invalidName],
    ["street", "x".repeat(LIMITS.ADDRESS_MAX + 1), MESSAGES.maxChars(LIMITS.ADDRESS_MAX)],
    ["note", "x".repeat(LIMITS.NOTE_MAX + 1), MESSAGES.maxChars(LIMITS.NOTE_MAX)],
  ])("rejects invalid %s", (field, value, message) => {
    const result = checkoutFormSchema.safeParse({ ...valid, [field]: value });
    expect(messagesByField(result)[field]).toBe(message);
  });

  it("requires the terms checkbox to be exactly true", () => {
    expect(checkoutFormSchema.safeParse({ ...valid, acceptTerms: "true" }).success).toBe(false);
    expect(checkoutFormSchema.safeParse({ ...valid, acceptTerms: undefined }).success).toBe(false);
  });
});

describe("honeypot", () => {
  it("is empty for people and filled for bots", () => {
    expect(isHoneypotFilled(checkoutFormSchema.parse(valid))).toBe(false);
    expect(isHoneypotFilled(checkoutFormSchema.parse({ ...valid, hp: undefined }))).toBe(false);
    expect(isHoneypotFilled(checkoutFormSchema.parse({ ...valid, hp: "   " }))).toBe(false);
    expect(isHoneypotFilled(checkoutFormSchema.parse({ ...valid, hp: "http://spam" }))).toBe(true);
  });
});

describe("placeOrderSchema", () => {
  it("strips client-sent prices and totals", () => {
    const out = placeOrderSchema.parse({
      ...valid,
      lines: [{ variantId: "v1", quantity: 1, price: 1, unitPrice: 1 }],
      total: 1,
      subtotal: 1,
      shippingFee: 0,
      zone: "KAKANJ",
    });
    expect(out.lines).toEqual([{ variantId: "v1", quantity: 1 }]);
    expect(out).not.toHaveProperty("total");
    expect(out).not.toHaveProperty("shippingFee");
    expect(out).not.toHaveProperty("zone");
  });

  it("requires at least one line", () => {
    const result = placeOrderSchema.safeParse({ ...valid, lines: [] });
    expect(messagesByField(result).lines).toBe(CHECKOUT_MESSAGES.emptyCart);
  });

  it.each([
    ["zero quantity", [{ variantId: "v1", quantity: 0 }]],
    ["quantity above the limit", [{ variantId: "v1", quantity: LIMITS.QUANTITY_MAX + 1 }]],
    ["fractional quantity", [{ variantId: "v1", quantity: 1.5 }]],
    ["duplicate variants", [lines[0], lines[0]]],
    [
      "too many lines",
      Array.from({ length: LIMITS.CART_LINES_MAX + 1 }, (_, i) => ({
        variantId: `v${i}`,
        quantity: 1,
      })),
    ],
  ])("rejects %s", (_name, badLines) => {
    expect(placeOrderSchema.safeParse({ ...valid, lines: badLines }).success).toBe(false);
  });

  it("accepts an optional integer expectedTotal", () => {
    expect(placeOrderSchema.parse({ ...valid, lines, expectedTotal: 3980 }).expectedTotal).toBe(
      3980,
    );
    expect(placeOrderSchema.safeParse({ ...valid, lines, expectedTotal: 39.8 }).success).toBe(
      false,
    );
    expect(placeOrderSchema.safeParse({ ...valid, lines, expectedTotal: -1 }).success).toBe(false);
  });
});

describe("priceCartRequestSchema", () => {
  it("accepts an empty cart and an optional city", () => {
    expect(priceCartRequestSchema.parse({ lines: [] })).toEqual({ lines: [] });
    expect(priceCartRequestSchema.parse({ lines, cityId: "c1" }).cityId).toBe("c1");
  });
});
