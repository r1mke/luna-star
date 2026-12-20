/**
 * Auth input schemas, shared by the forms (client-side validation) and the
 * server actions (`schema.safeParse` before anything else).
 */
import { LIMITS } from "@/shared/limits";
import { emailSchema, personNameSchema, phoneBaSchema } from "@/shared/schemas/common";
import { z } from "@/shared/validation/messages";

import { isCommonPassword } from "./common-passwords";

export const AUTH_MESSAGES = {
  passwordTooCommon: "Ova lozinka je previše česta. Odaberite neku drugu.",
  passwordsDontMatch: "Lozinke se ne podudaraju",
  consentRequired: "Potrebna je vaša saglasnost za otvaranje naloga",
  invalidLink: "Link nije ispravan ili je istekao. Zatražite novi.",
} as const;

/**
 * Password confirmation check that also runs when other fields are invalid,
 * so the form shows every error at once.
 */
const passwordsMatch = {
  error: AUTH_MESSAGES.passwordsDontMatch,
  path: ["confirmPassword"],
  when: ({ value }: { value: unknown }) => {
    const v = value as { password?: unknown; confirmPassword?: unknown } | undefined;
    return typeof v?.password === "string" && typeof v?.confirmPassword === "string";
  },
};

/** Empty strings from form fields mean "not provided". */
const emptyToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

/** New password: length only (no composition rules) and not a common password. */
export const passwordSchema = z
  .string()
  .min(LIMITS.PASSWORD_MIN)
  .max(LIMITS.PASSWORD_MAX)
  .refine((v) => !isCommonPassword(v), { error: AUTH_MESSAGES.passwordTooCommon });

/** Raw token from an e-mailed link (base64url, 43 chars for 32 random bytes). */
export const authTokenSchema = z
  .string()
  .trim()
  .min(20)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/, { error: AUTH_MESSAGES.invalidLink });

/** Checkbox value from FormData ("on") or a boolean from JSON. */
const checkboxSchema = z.preprocess(
  (v) => v === true || v === "on" || v === "true",
  z.literal(true, { error: AUTH_MESSAGES.consentRequired }),
);

export const registerSchema = z
  .object({
    name: personNameSchema,
    email: emailSchema,
    phone: z.preprocess(emptyToUndefined, phoneBaSchema.optional()),
    password: passwordSchema,
    confirmPassword: z.string().min(1).max(LIMITS.PASSWORD_MAX),
    consent: checkboxSchema,
  })
  .refine((v) => v.password === v.confirmPassword, passwordsMatch);

/** Login never applies the password policy (old passwords must keep working). */
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(LIMITS.PASSWORD_MAX),
});

/** E-mail verification: the link token plus the password chosen at registration. */
export const verifyEmailSchema = z.object({
  token: authTokenSchema,
  password: z.string().min(1).max(LIMITS.PASSWORD_MAX),
});

export const emailOnlySchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({
    token: authTokenSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1).max(LIMITS.PASSWORD_MAX),
  })
  .refine((v) => v.password === v.confirmPassword, passwordsMatch);

export type RegisterInput = z.input<typeof registerSchema>;
export type Register = z.output<typeof registerSchema>;
export type LoginInput = z.input<typeof loginSchema>;
export type ResetPasswordInput = z.input<typeof resetPasswordSchema>;

/** Field → first error message, for forms. */
export type FieldErrors = Partial<Record<string, string>>;

export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_form");
    out[key] ??= issue.message;
  }
  return out;
}
