/**
 * Product listing URL state (category, /akcija, /novo). The URL is the single
 * source of truth for filters, sorting and pagination: the server parses it
 * with `parseListingQuery` and client controls build the next URL with
 * `listingSearchParams` (listing-query.ts). Invalid values are dropped silently (never a 500):
 * a shared or hand-edited link always renders something sensible.
 */
import { LIMITS } from "@/shared/limits";
import {
  DEFAULT_LISTING_SORT,
  LISTING_MAX_FILTER_VALUES,
  LISTING_MAX_PAGE,
  LISTING_PARAMS,
  LISTING_SORTS,
  type ListingQuery,
} from "@/shared/listing-query";
import { z } from "@/shared/validation/messages";

export * from "@/shared/listing-query";

export type RawSearchParams = Record<string, string | string[] | undefined>;

const sizeValue = z.string().trim().min(1).max(LIMITS.SIZE_LABEL_MAX);
const colorValue = z
  .string()
  .trim()
  .min(1)
  .max(LIMITS.COLOR_NAME_MAX)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const priceKm = z.coerce
  .number()
  .int()
  .min(0)
  .max(LIMITS.PRICE_MAX / 100);
const pageValue = z.coerce.number().int().min(1).max(LISTING_MAX_PAGE);
const flagValue = z.enum(["1", "true", "da"]);

const all = (value: string | string[] | undefined): string[] =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];
const first = (value: string | string[] | undefined): string | undefined => all(value)[0];

/** Keeps the valid values of a repeated parameter (also accepts comma-separated). */
function multi(value: string | string[] | undefined, schema: z.ZodType<string>): string[] {
  const out: string[] = [];
  for (const raw of all(value).flatMap((v) => v.split(","))) {
    const parsed = schema.safeParse(raw);
    if (parsed.success && !out.includes(parsed.data)) out.push(parsed.data);
    if (out.length >= LISTING_MAX_FILTER_VALUES) break;
  }
  return out;
}

function single<T>(value: string | string[] | undefined, schema: z.ZodType<T>): T | undefined {
  const raw = first(value);
  if (raw === undefined || raw === "") return undefined;
  const parsed = schema.safeParse(raw);
  return parsed.success ? parsed.data : undefined;
}

/** Parses Next.js `searchParams` into a valid listing query; invalid parts fall back to defaults. */
export function parseListingQuery(params: RawSearchParams): ListingQuery {
  const p = LISTING_PARAMS;
  let priceMin = single(params[p.priceMin], priceKm) ?? null;
  let priceMax = single(params[p.priceMax], priceKm) ?? null;
  if (priceMin !== null && priceMax !== null && priceMin > priceMax) {
    [priceMin, priceMax] = [priceMax, priceMin];
  }
  return {
    sizes: multi(params[p.size], sizeValue),
    colors: multi(params[p.color], colorValue),
    priceMin: priceMin === null ? null : priceMin * 100,
    priceMax: priceMax === null ? null : priceMax * 100,
    onSale: single(params[p.onSale], flagValue) !== undefined,
    inStock: single(params[p.inStock], flagValue) !== undefined,
    sort: single(params[p.sort], z.enum(LISTING_SORTS)) ?? DEFAULT_LISTING_SORT,
    page: single(params[p.page], pageValue) ?? 1,
  };
}
