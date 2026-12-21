/** Building blocks for admin form schemas. Inputs are what the form holds (strings). */
import { fromSarajevoLocal } from "@/domain/local-time";
import { SLUG_PATTERN } from "@/domain/slug";
import { parseKM } from "@/shared/km-input";
import { LIMITS } from "@/shared/limits";
import { MESSAGES, z } from "@/shared/validation/messages";

/** cuid or uuid; anything else can't be one of our ids. */
export const idSchema = z
  .string()
  .min(1, { error: MESSAGES.invalidOption })
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/);
export const byIdSchema = z.object({ id: idSchema });
export const moveSchema = z.object({ id: idSchema, direction: z.enum(["up", "down"]) });

export const requiredText = (max: number) => z.string().trim().min(1).max(max);
/** Empty input is stored as NULL. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));

/** Empty = generate from the name. */
export const slugFieldSchema = z
  .string()
  .trim()
  .max(LIMITS.SLUG_MAX)
  .refine((v) => v === "" || SLUG_PATTERN.test(v), {
    error: "Samo mala slova bez kvačica, brojevi i crtice (npr. zimska-jakna)",
  })
  .transform((v) => (v === "" ? null : v));

/** Price typed in KM → feninga. */
export const kmPriceSchema = z.string().transform((value, ctx) => {
  const feninga = parseKM(value);
  const message =
    value.trim() === ""
      ? MESSAGES.required
      : feninga === null
        ? "Unesite iznos u KM, npr. 39,90"
        : feninga < LIMITS.PRICE_MIN || feninga > LIMITS.PRICE_MAX
          ? "Iznos mora biti između 0,01 i 100.000 KM"
          : null;
  if (message !== null || feninga === null) {
    ctx.addIssue({ code: "custom", message: message ?? MESSAGES.invalid });
    return z.NEVER;
  }
  return feninga;
});

/** datetime-local value in Europe/Sarajevo → Date; empty = no bound. */
export const localDateTimeSchema = z.string().transform((value, ctx) => {
  if (value.trim() === "") return null;
  const date = fromSarajevoLocal(value.trim());
  if (date === null) {
    ctx.addIssue({ code: "custom", message: "Neispravan datum ili vrijeme" });
    return z.NEVER;
  }
  return date;
});

export const periodIsValid = (v: { startsAt: Date | null; endsAt: Date | null }) =>
  v.startsAt === null || v.endsAt === null || v.endsAt.getTime() > v.startsAt.getTime();
export const PERIOD_ERROR = { error: "Kraj mora biti poslije početka", path: ["endsAt"] };

/** First message per field, keyed by the dotted path ("config.slides.0.title"). */
export function issuesByPath(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[issue.path.join(".")] ??= issue.message;
  return out;
}
