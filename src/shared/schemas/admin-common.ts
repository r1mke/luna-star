/** Building blocks for admin forms and admin list URLs (`?status=…&stranica=2`). */
import { isCalendarDay } from "@/domain/day-range";
import { fromSarajevoLocal } from "@/domain/local-time";
import { SLUG_PATTERN } from "@/domain/slug";
import { LIMITS } from "@/shared/limits";
import { parseKM } from "@/shared/money-input";
import { MESSAGES, z } from "@/shared/validation/messages";

/** cuid or uuid; anything else can't be one of our ids. */
export const idSchema = z
  .string()
  .trim()
  .min(1, { error: MESSAGES.invalidOption })
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/);
export const byIdSchema = z.object({ id: idSchema });
export const moveSchema = z.object({ id: idSchema, direction: z.enum(["up", "down"]) });

/** Optional text: trimmed, empty → null. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

export const requiredText = (max: number) => z.string().trim().min(1).max(max);

/** HTML checkbox: "on" when ticked, absent otherwise. */
export const checkboxSchema = z
  .literal("on")
  .optional()
  .transform((v) => v === "on");

/** First message per field; nested paths are joined ("items.0.quantity"). */
export function adminFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    out[issue.path.length > 0 ? issue.path.join(".") : "_form"] ??= issue.message;
  }
  return out;
}

// --- catalog forms ------------------------------------------------------------

/** Like `optionalText`, but the form must send the field (a missing one never clears the column). */
export const nullableText = (max: number) =>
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

// --- URL state ---------------------------------------------------------------

export type RawSearchParams = Record<string, string | string[] | undefined>;

export const PAGE_PARAM = "stranica";
export const ADMIN_PAGE_SIZE = 20;

/** One URL parameter; invalid or missing values become null (a bad link never fails). */
export function urlParam<T>(params: RawSearchParams, name: string, schema: z.ZodType<T>): T | null {
  const raw = params[name];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === undefined || value.trim() === "") return null;
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export const daySchema = z.string().trim().refine(isCalendarDay, { error: MESSAGES.invalid });
export const searchSchema = z.string().trim().min(1).max(LIMITS.ADMIN_SEARCH_MAX);
const pageSchema = z.coerce.number().int().min(1).max(100_000);

export const pageParam = (params: RawSearchParams): number =>
  urlParam(params, PAGE_PARAM, pageSchema) ?? 1;

/** Path with the non-empty parameters; page 1 is omitted. */
export function adminHref(
  path: string,
  params: Record<string, string | number | null | undefined>,
): string {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === "") continue;
    if (name === PAGE_PARAM && Number(value) <= 1) continue;
    query.set(name, String(value));
  }
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}
