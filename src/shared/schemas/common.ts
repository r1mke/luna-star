/**
 * Reusable zod schemas shared by forms (zodResolver) and the server
 * (`schema.parse` before anything else). Limits come from `@/shared/limits`.
 */
import { LIMITS } from "@/shared/limits";
import { MESSAGES, z } from "@/shared/validation/messages";

/** E-mail: trimmed, lower-cased, max 254 chars (RFC 5321). */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(LIMITS.EMAIL_MAX)
  .pipe(z.email());

/** First/last/full name: letters (any script, incl. č ć š ž đ), spaces, hyphen, apostrophe, dot. */
const NAME_PATTERN = /^\p{L}[\p{L}\p{M} '’.-]*$/u;

export const personNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(LIMITS.PERSON_NAME_MAX)
  .regex(NAME_PATTERN, { error: MESSAGES.invalidName });

/**
 * BiH phone numbers.
 *
 * Accepts national (`062 555 123`, `033/123-456`) and international
 * (`+387 62 555 123`, `00387 62 555 123`) notation; spaces, dashes, slashes,
 * dots and parentheses are ignored.
 *
 * Valid national significant numbers (without leading 0):
 * - mobile:   6X + 6–7 digits   (e.g. 62 555 123, 60 123 4567)
 * - landline: 3X / 49 / 5X + 6 digits (e.g. 33 123 456, 49 123 456, 51 123 456)
 *
 * Returns the E.164 form (`+38762555123`) or `null` if invalid.
 */
export function normalizeBaPhone(input: string): string | null {
  const compact = input.replace(/[\s\-/.()]/g, "");
  let national: string;
  if (compact.startsWith("+387")) national = compact.slice(4);
  else if (compact.startsWith("00387")) national = compact.slice(5);
  else if (compact.startsWith("0")) national = compact.slice(1);
  else return null;

  // International form sometimes carries the trunk 0 ("+387 062 …").
  if (national.startsWith("0") && compact[0] !== "0") national = national.slice(1);

  const isMobile = /^6\d{7,8}$/.test(national);
  const isLandline = /^(3\d|49|5\d)\d{6}$/.test(national);
  return isMobile || isLandline ? `+387${national}` : null;
}

export const phoneBaSchema = z
  .string()
  .trim()
  .min(1)
  .max(LIMITS.PHONE_MAX)
  .refine((v) => normalizeBaPhone(v) !== null, { error: MESSAGES.invalidPhone })
  .transform((v) => normalizeBaPhone(v) as string);

/** Optional free-text note (e.g. order note). Empty input becomes `undefined`. */
export const noteSchema = z
  .string()
  .trim()
  .max(LIMITS.NOTE_MAX)
  .optional()
  .transform((v) => (v ? v : undefined));

/** Admin-editable shop setting (`Setting` model). */
export const settingSchema = z.object({
  key: z
    .string()
    .trim()
    .min(1)
    .max(LIMITS.SETTING_KEY_MAX)
    .regex(/^[a-z0-9_.-]+$/, { error: MESSAGES.invalidSettingKey }),
  value: z.string().max(LIMITS.SETTING_VALUE_MAX),
});

export type SettingInput = z.input<typeof settingSchema>;
export type Setting = z.output<typeof settingSchema>;
