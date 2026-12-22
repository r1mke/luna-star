/**
 * Listing rules (pure): price filter and sort on the EFFECTIVE (discounted)
 * price, pagination math. The caller prices the items for `now` first.
 */

export type ListingSortKey =
  | "novo"
  | "cijena-rastuce"
  | "cijena-opadajuce"
  | "popularno"
  /** Keeps the given order (search rank). */
  | "relevantno";

export interface ListingItem {
  id: string;
  /** Effective unit price (feninga) after the best active discount. */
  finalPrice: number;
  isFeatured: boolean;
  /** publishedAt (or createdAt) in ms; newer first for "novo". */
  publishedAt: number;
}

/** Inclusive price range on the effective price; null bounds are open. */
export function filterByPrice<T extends ListingItem>(
  items: readonly T[],
  min: number | null,
  max: number | null,
): T[] {
  return items.filter(
    (item) => (min === null || item.finalPrice >= min) && (max === null || item.finalPrice <= max),
  );
}

const newestFirst = (a: ListingItem, b: ListingItem) =>
  b.publishedAt - a.publishedAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * Stable, deterministic sort (ties: newest, then id).
 * "popularno" has no sales data yet: featured first, then newest.
 * TODO(F5): rank "popularno" by units sold once orders exist.
 */
export function sortListing<T extends ListingItem>(items: readonly T[], sort: ListingSortKey): T[] {
  const copy = [...items];
  switch (sort) {
    case "cijena-rastuce":
      return copy.sort((a, b) => a.finalPrice - b.finalPrice || newestFirst(a, b));
    case "cijena-opadajuce":
      return copy.sort((a, b) => b.finalPrice - a.finalPrice || newestFirst(a, b));
    case "popularno":
      return copy.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || newestFirst(a, b));
    case "novo":
      return copy.sort(newestFirst);
    case "relevantno":
      return copy;
  }
}

export interface Page<T> {
  items: T[];
  /** 1-based, clamped to [1, pageCount]. */
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
}

/** Slices one page. A page past the end is clamped to the last page (never empty when total > 0). */
export function paginate<T>(items: readonly T[], page: number, pageSize: number): Page<T> {
  const size = Math.max(1, Math.floor(pageSize));
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pageCount);
  const start = (current - 1) * size;
  return {
    items: items.slice(start, start + size),
    page: current,
    pageCount,
    total,
    pageSize: size,
  };
}

/**
 * Page numbers to show in a pagination bar: always first and last, the
 * current page with `radius` neighbours, and `null` for a gap ("…").
 * paginationWindow(6, 10) → [1, null, 5, 6, 7, null, 10]
 */
export function paginationWindow(
  current: number,
  pageCount: number,
  radius = 1,
): (number | null)[] {
  const pages: (number | null)[] = [];
  for (let n = 1; n <= pageCount; n++) {
    const near = Math.abs(n - current) <= radius;
    if (n === 1 || n === pageCount || near) {
      pages.push(n);
    } else if (pages[pages.length - 1] !== null) {
      pages.push(null);
    }
  }
  // A gap of exactly one page is shown as that page instead of "…".
  return pages.flatMap((p, i) => {
    if (p !== null) return [p];
    const prev = pages[i - 1] as number;
    const next = pages[i + 1] as number;
    return next - prev === 2 ? [prev + 1] : [null];
  });
}

/** Display range of sizes for a card: ["S","M","L"] → "S–L". */
export function sizeRangeLabel(sizes: readonly string[]): string {
  if (sizes.length === 0) return "";
  if (sizes.length === 1) return sizes[0]!;
  return `${sizes[0]}–${sizes[sizes.length - 1]}`;
}
