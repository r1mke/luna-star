/**
 * Product listing URL state (category, /akcija, /novo). The URL is the single
 * source of truth for filters, sorting and pagination: the server parses it
 * with `parseListingQuery` and client controls build the next URL with
 * `listingSearchParams`. Invalid values are dropped silently (never a 500):
 * a shared or hand-edited link always renders something sensible.
 */
import { LIMITS } from "@/shared/limits";
import { z } from "@/shared/validation/messages";

export const LISTING_SORTS = ["novo", "cijena-rastuce", "cijena-opadajuce", "popularno"] as const;
export type ListingSort = (typeof LISTING_SORTS)[number];
export const DEFAULT_LISTING_SORT: ListingSort = "novo";

export const LISTING_SORT_LABELS: Record<ListingSort, string> = {
  novo: "Najnovije",
  "cijena-rastuce": "Cijena: niža → viša",
  "cijena-opadajuce": "Cijena: viša → niža",
  popularno: "Popularno",
};

export const LISTING_PAGE_SIZE = 24;
/** Upper bound for `?stranica=`; deeper pages are clamped to the last page anyway. */
export const LISTING_MAX_PAGE = 500;
/** Max values per multi-value filter (sizes, colors). */
export const LISTING_MAX_FILTER_VALUES = 20;

/** Query parameter names (Bosnian, they are visible in shared links). */
export const LISTING_PARAMS = {
  size: "velicina",
  color: "boja",
  priceMin: "cijena_od",
  priceMax: "cijena_do",
  onSale: "akcija",
  inStock: "dostupno",
  sort: "sortiraj",
  page: "stranica",
} as const;

export type ListingQuery = {
  sizes: string[];
  /** Color slugs (see `colorSlug`). */
  colors: string[];
  /** Feninga, inclusive. The URL carries whole KM. */
  priceMin: number | null;
  priceMax: number | null;
  onSale: boolean;
  inStock: boolean;
  sort: ListingSort;
  page: number;
};

export const DEFAULT_LISTING_QUERY: ListingQuery = {
  sizes: [],
  colors: [],
  priceMin: null,
  priceMax: null,
  onSale: false,
  inStock: false,
  sort: DEFAULT_LISTING_SORT,
  page: 1,
};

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

/**
 * Serializes a query to URL params, omitting defaults so URLs stay short and
 * canonical (`?velicina=M&velicina=L&sortiraj=cijena-rastuce`).
 */
export function listingSearchParams(query: Partial<ListingQuery>): URLSearchParams {
  const p = LISTING_PARAMS;
  const out = new URLSearchParams();
  for (const size of query.sizes ?? []) out.append(p.size, size);
  for (const color of query.colors ?? []) out.append(p.color, color);
  if (query.priceMin != null) out.set(p.priceMin, String(Math.floor(query.priceMin / 100)));
  if (query.priceMax != null) out.set(p.priceMax, String(Math.ceil(query.priceMax / 100)));
  if (query.onSale) out.set(p.onSale, "1");
  if (query.inStock) out.set(p.inStock, "1");
  if (query.sort && query.sort !== DEFAULT_LISTING_SORT) out.set(p.sort, query.sort);
  if (query.page && query.page > 1) out.set(p.page, String(query.page));
  return out;
}

/** `path` + serialized query (no trailing `?` when empty). */
export function listingHref(path: string, query: Partial<ListingQuery>): string {
  const qs = listingSearchParams(query).toString();
  return qs ? `${path}?${qs}` : path;
}

/** Whether any filter (not sort/page) is set. */
export function hasListingFilters(query: ListingQuery): boolean {
  return (
    query.sizes.length > 0 ||
    query.colors.length > 0 ||
    query.priceMin !== null ||
    query.priceMax !== null ||
    query.onSale ||
    query.inStock
  );
}

const TRANSLIT: Record<string, string> = { č: "c", ć: "c", š: "s", ž: "z", đ: "dj" };

/** URL slug of a color name: "Puder roza" → "puder-roza", "Rđasta" → "rdjasta". */
export function colorSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[čćšžđ]/g, (c) => TRANSLIT[c] ?? c)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
