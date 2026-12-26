import { describe, expect, it } from "vitest";

import { LIMITS } from "@/shared/limits";

import {
  ACCOUNT_MESSAGES,
  addressSchema,
  changePasswordSchema,
  orderNumberSchema,
  profileSchema,
} from "./account";
import { fieldErrors } from "./auth";
import { EXCHANGE_REQUEST_MESSAGES, exchangeRequestSchema } from "./exchange-request";

describe("profileSchema", () => {
  it("normalizes the phone and treats an empty one as not provided", () => {
    expect(profileSchema.parse({ name: " Amra ", phone: "062 555 123" })).toEqual({
      name: "Amra",
      phone: "+38762555123",
    });
    expect(profileSchema.parse({ name: "Amra", phone: " " }).phone).toBeUndefined();
  });

  it("ignores unknown keys such as role or email", () => {
    expect(profileSchema.parse({ name: "Amra", role: "OWNER", email: "a@b.ba" })).toEqual({
      name: "Amra",
    });
  });
});

describe("changePasswordSchema", () => {
  const valid = {
    currentPassword: "stara duga lozinka",
    newPassword: "nova duga lozinka",
    confirmPassword: "nova duga lozinka",
  };
  it("accepts a valid change", () => {
    expect(changePasswordSchema.safeParse(valid).success).toBe(true);
  });
  it("rejects a mismatch, an unchanged and a short password", () => {
    const errors = (v: object) => {
      const r = changePasswordSchema.safeParse({ ...valid, ...v });
      return r.success ? {} : fieldErrors(r.error);
    };
    expect(errors({ confirmPassword: "nesto" }).confirmPassword).toBe("Lozinke se ne podudaraju");
    expect(errors({ currentPassword: valid.newPassword }).newPassword).toBe(
      ACCOUNT_MESSAGES.passwordUnchanged,
    );
    expect(errors({ newPassword: "kratka", confirmPassword: "kratka" }).newPassword).toBeTruthy();
  });
});

describe("addressSchema", () => {
  const valid = { fullName: "Amra", phone: "062555123", street: "Demo ulica 5", cityId: "c1" };
  it("defaults isDefault to false", () => {
    expect(addressSchema.parse(valid).isDefault).toBe(false);
  });
  it("enforces the shared limits", () => {
    const street = (n: number) =>
      addressSchema.safeParse({ ...valid, street: "x".repeat(n) }).success;
    expect(street(LIMITS.ADDRESS_MAX)).toBe(true);
    expect(street(LIMITS.ADDRESS_MAX + 1)).toBe(false);
  });
});

describe("orderNumberSchema", () => {
  it.each([
    ["MS-000001", true],
    ["MS-1", false],
    ["ms-000001", false],
    ["MS-000001'", false],
  ])("%s → %s", (v, ok) => expect(orderNumberSchema.safeParse(v).success).toBe(ok));
});

describe("exchangeRequestSchema", () => {
  const valid = {
    orderNumber: "MS-000001",
    type: "EXCHANGE",
    reason: "WRONG_SIZE",
    items: [{ orderItemId: "i1", quantity: 1, newVariantId: "v2" }],
  };
  const messages = (v: object) => {
    const r = exchangeRequestSchema.safeParse({ ...valid, ...v });
    return r.success ? [] : r.error.issues.map((i) => i.message);
  };

  it("accepts an exchange, and a return without a replacement", () => {
    expect(messages({})).toEqual([]);
    expect(messages({ type: "RETURN", items: [{ orderItemId: "i1", quantity: 1 }] })).toEqual([]);
  });
  it("requires a replacement for an exchange, items, and a description for OTHER", () => {
    expect(messages({ items: [{ orderItemId: "i1", quantity: 1 }] })).toEqual([
      EXCHANGE_REQUEST_MESSAGES.chooseReplacement,
    ]);
    expect(messages({ items: [] })).toContain(EXCHANGE_REQUEST_MESSAGES.noItems);
    expect(messages({ reason: "OTHER", note: " " })).toEqual([
      EXCHANGE_REQUEST_MESSAGES.describeReason,
    ]);
  });
  it("reports a missing replacement together with a missing reason", () => {
    expect(messages({ reason: "", items: [{ orderItemId: "i1", quantity: 1 }] })).toEqual([
      EXCHANGE_REQUEST_MESSAGES.chooseReason,
      EXCHANGE_REQUEST_MESSAGES.chooseReplacement,
    ]);
    for (const garbage of [null, "x", {}, { ...valid, items: [null] }]) {
      expect(exchangeRequestSchema.safeParse(garbage).success).toBe(false);
    }
  });
  it("rejects duplicate lines and invalid quantities", () => {
    const line = valid.items[0];
    expect(messages({ items: [line, line] })).toHaveLength(1);
    expect(messages({ items: [{ ...line, quantity: 0 }] })).toHaveLength(1);
    expect(messages({ items: [{ ...line, quantity: LIMITS.QUANTITY_MAX + 1 }] })).toHaveLength(1);
  });
});
