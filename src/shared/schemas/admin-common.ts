/** Building blocks for admin forms and admin list URLs (`?status=…&stranica=2`). */
import { isCalendarDay } from "@/domain/day-range";
import { LIMITS } from "@/shared/limits";
import { MESSAGES, z } from "@/shared/validation/messages";

/** Ids are cuids; the bound only keeps garbage out. */
export const idSchema = z.string().trim().min(1).max(64);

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
