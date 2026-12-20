import { describe, expect, it } from "vitest";

import { LIMITS } from "@/shared/limits";

import {
  AUTH_MESSAGES,
  authTokenSchema,
  fieldErrors,
  loginSchema,
  passwordSchema,
  registerSchema,
  resetPasswordSchema,
} from "./auth";
import { isCommonPassword } from "./common-passwords";

const valid = {
  name: "Amra Hodžić",
  email: "  Amra@Example.COM ",
  phone: "",
  password: "moja duga lozinka",
  confirmPassword: "moja duga lozinka",
  consent: "on",
};

function errorsOf(
  schema: { safeParse: (v: unknown) => { success: boolean; error?: unknown } },
  v: unknown,
) {
  const r = schema.safeParse(v);
  if (r.success) return {};
  return fieldErrors(r.error as never);
}

describe("passwordSchema", () => {
  it("accepts PASSWORD_MIN … PASSWORD_MAX characters without composition rules", () => {
    expect(passwordSchema.safeParse("a".repeat(9) + "b").success).toBe(true);
    expect(passwordSchema.safeParse("x".repeat(LIMITS.PASSWORD_MAX)).success).toBe(true);
  });

  it("rejects short and too long passwords with Bosnian messages", () => {
    expect(passwordSchema.safeParse("kratka123").error?.issues[0]?.message).toBe(
      "Najmanje 10 znakova",
    );
    expect(
      passwordSchema.safeParse("x".repeat(LIMITS.PASSWORD_MAX + 1)).error?.issues[0]?.message,
    ).toBe("Najviše 128 znakova");
  });

  it("rejects common passwords case-insensitively", () => {
    for (const pw of ["1234567890", "Password123", "QWERTYUIOP", "lozinka123"]) {
      expect(isCommonPassword(pw)).toBe(true);
      expect(passwordSchema.safeParse(pw).error?.issues[0]?.message).toBe(
        AUTH_MESSAGES.passwordTooCommon,
      );
    }
  });
});

describe("registerSchema", () => {
  it("normalizes e-mail and treats an empty phone as not given", () => {
    const r = registerSchema.parse(valid);
    expect(r.email).toBe("amra@example.com");
    expect(r.phone).toBeUndefined();
    expect(r.consent).toBe(true);
  });

  it("normalizes a BiH phone to E.164", () => {
    expect(registerSchema.parse({ ...valid, phone: "062 123 456" }).phone).toBe("+38762123456");
  });

  it("requires matching passwords and consent", () => {
    const errors = errorsOf(registerSchema, {
      ...valid,
      confirmPassword: "nešto drugo skroz",
      consent: undefined,
    });
    expect(errors.confirmPassword).toBe("Lozinke se ne podudaraju");
    expect(errors.consent).toBe(AUTH_MESSAGES.consentRequired);
  });

  it("reports Bosnian messages for invalid fields", () => {
    const errors = errorsOf(registerSchema, {
      ...valid,
      name: "",
      email: "nije-email",
      phone: "123",
    });
    expect(errors.name).toBe("Obavezno polje");
    expect(errors.email).toBe("Neispravna e-mail adresa");
    expect(errors.phone).toBe("Neispravan broj telefona (npr. 062 123 456)");
  });
});

describe("loginSchema", () => {
  it("does not apply the password policy (old passwords keep working)", () => {
    expect(loginSchema.safeParse({ email: "a@b.ba", password: "kratka" }).success).toBe(true);
  });

  it("requires both fields", () => {
    const errors = errorsOf(loginSchema, { email: "", password: "" });
    expect(errors.email).toBe("Obavezno polje");
    expect(errors.password).toBe("Obavezno polje");
  });
});

describe("tokens", () => {
  it("accepts base64url tokens only", () => {
    expect(authTokenSchema.safeParse("a".repeat(43)).success).toBe(true);
    expect(authTokenSchema.safeParse("abc").success).toBe(false);
    expect(authTokenSchema.safeParse("<script>alert(1)</script>xxxxxxxx").success).toBe(false);
  });

  it("resetPasswordSchema validates token, policy and confirmation", () => {
    const ok = resetPasswordSchema.safeParse({
      token: "A".repeat(43),
      password: "nova duga lozinka",
      confirmPassword: "nova duga lozinka",
    });
    expect(ok.success).toBe(true);
    const errors = errorsOf(resetPasswordSchema, {
      token: "A".repeat(43),
      password: "1234567890",
      confirmPassword: "x",
    });
    expect(errors.password).toBe(AUTH_MESSAGES.passwordTooCommon);
    expect(errors.confirmPassword).toBe("Lozinke se ne podudaraju");
  });
});
