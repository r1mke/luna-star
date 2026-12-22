import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";
import { CACHE_TAGS } from "@/server/cache-tags";
import { db } from "@/server/db";
import { getPricingContext } from "@/server/pricing/context";
import { getShopSettings } from "@/server/settings";
import {
  DEFAULT_LISTING_QUERY,
  LISTING_PAGE_SIZE,
  colorSlug,
  type ListingQuery,
} from "@/shared/schemas/listing";

import { descendantIds } from "./category-tree";
import {
  buildFacets,
  buildListingPage,
  isOnSale,
  priceRows,
  toProductCard,
  type ListingFacets,
  type ListingPage,
  type ListingRow,
  type ProductCardData,
} from "./listing-core";
import { getCategoryTree } from "./navigation";

export type { ListingFacets, ListingPage, ProductCardData } from "./listing-core";

/**
 * Product listings: the database narrows the candidates (published, category
 * with descendants, new/featured, sizes/colors/stock), then the rows are
 * priced for `now` with the domain and filtered by sale and EFFECTIVE price,
 * sorted and paginated in memory.
 *
 * Rows are cached (tag `products`), prices are not: weekly discounts depend on
 * the current day, so every request prices the cached rows with `new Date()`.
 * Callers must be request-time (`await connection()`) before calling.
 *
 * Scale note: in-memory pricing/sorting loads every candidate of a listing.
 * Fine for this boutique catalog (hundreds of products).
 * TODO: past ~2000 published products, move effective-price filter/sort into
 * SQL (materialized effective price refreshed on discount changes).
 */

type CandidateFilter = {
  categoryIds: string[] | null;
  isNew: boolean;
  featured: boolean;
  productIds: string[] | null;
  sizes: string[];
  colorIds: string[];
  inStock: boolean;
};

const ROW_SELECT = {
  id: true,
  slug: true,
  name: true,
  categoryId: true,
  basePrice: true,
  isNew: true,
  isFeatured: true,
  publishedAt: true,
  createdAt: true,
  colors: {
    orderBy: { position: "asc" },
    select: { color: { select: { id: true, name: true, hex: true } } },
  },
  images: {
    where: { isVideo: false },
    orderBy: { position: "asc" },
    select: { url: true, alt: true, width: true, height: true, colorId: true },
  },
  variants: {
    select: {
      colorId: true,
      stock: true,
      size: { select: { label: true, position: true, system: { select: { position: true } } } },
    },
  },
} satisfies Prisma.ProductSelect;

/** Cached candidate rows for one filter combination (args are the cache key). */
async function loadCandidates(filter: CandidateFilter): Promise<ListingRow[]> {
  "use cache";
  cacheTag(CACHE_TAGS.products);
  cacheLife("hours");

  const variantFilter: Prisma.VariantWhereInput | null =
    filter.inStock || filter.sizes.length > 0 || filter.colorIds.length > 0
      ? {
          stock: { gt: 0 },
          ...(filter.sizes.length > 0 && { size: { label: { in: filter.sizes } } }),
          ...(filter.colorIds.length > 0 && { colorId: { in: filter.colorIds } }),
        }
      : null;

  const rows = await db.product.findMany({
    where: {
      status: "PUBLISHED",
      ...(filter.categoryIds && { categoryId: { in: filter.categoryIds } }),
      ...(filter.isNew && { isNew: true }),
      ...(filter.featured && { isFeatured: true }),
      ...(filter.productIds && { id: { in: filter.productIds } }),
      ...(variantFilter && { variants: { some: variantFilter } }),
    },
    select: ROW_SELECT,
  });

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    categoryId: r.categoryId,
    basePrice: r.basePrice,
    isNew: r.isNew,
    isFeatured: r.isFeatured,
    publishedAt: r.publishedAt,
    createdAt: r.createdAt,
    colors: r.colors.map((c) => c.color),
    images: r.images,
    variants: r.variants.map((v) => ({
      colorId: v.colorId,
      stock: v.stock,
      size: v.size.label,
      sizeOrder: v.size.system.position * 1000 + v.size.position,
    })),
  }));
}

/** Color slug → id (colors are few; cached with the products). */
async function getColorIdsBySlug(): Promise<Record<string, string>> {
  "use cache";
  cacheTag(CACHE_TAGS.products);
  cacheLife("hours");
  const colors = await db.color.findMany({ select: { id: true, name: true } });
  return Object.fromEntries(colors.map((c) => [colorSlug(c.name), c.id]));
}

export type ListProductsInput = Partial<ListingQuery> & {
  /** Category slug; includes all visible descendants. */
  categorySlug?: string;
  /** Only products flagged "Novo". */
  isNew?: boolean;
  /**
   * Only these products (search matches), best first; sort "relevantno"
   * keeps this order.
   */
  productIds?: readonly string[];
  /** Override for tests; defaults to the current time. */
  now?: Date;
  pageSize?: number;
};

export type ListProductsResult = ListingPage & { facets: ListingFacets };

/**
 * One page of a listing with facets for the filter panel.
 * Returns null when `categorySlug` does not name a visible category.
 */
export async function listProducts(input: ListProductsInput): Promise<ListProductsResult | null> {
  const d = DEFAULT_LISTING_QUERY;
  const query: ListingQuery = {
    sizes: input.sizes ?? d.sizes,
    colors: input.colors ?? d.colors,
    priceMin: input.priceMin ?? d.priceMin,
    priceMax: input.priceMax ?? d.priceMax,
    onSale: input.onSale ?? d.onSale,
    inStock: input.inStock ?? d.inStock,
    sort: input.sort ?? d.sort,
    page: input.page ?? d.page,
  };
  const now = input.now ?? new Date();

  let categoryIds: string[] | null = null;
  if (input.categorySlug !== undefined) {
    const node = (await getCategoryTree()).bySlug[input.categorySlug];
    if (!node) return null;
    categoryIds = descendantIds(node);
  }

  const colorIds = query.colors.length > 0 ? await getColorIdsBySlug() : {};
  const base: CandidateFilter = {
    categoryIds,
    isNew: input.isNew ?? false,
    featured: false,
    // Sorted so the same matches share one cache entry; the rank is restored below.
    productIds: input.productIds ? [...input.productIds].sort() : null,
    sizes: [],
    colorIds: [],
    inStock: false,
  };
  const narrowed: CandidateFilter = {
    ...base,
    sizes: [...query.sizes].sort(),
    // Unknown color slugs match nothing (rather than being ignored).
    colorIds: query.colors.map((slug) => colorIds[slug] ?? "__none__").sort(),
    inStock: query.inStock,
  };
  const needsNarrowing =
    narrowed.sizes.length > 0 || narrowed.colorIds.length > 0 || narrowed.inStock;

  const [ctx, settings, baseRows, rows] = await Promise.all([
    getPricingContext(),
    getShopSettings(),
    loadCandidates(base),
    needsNarrowing ? loadCandidates(narrowed) : null,
  ]);

  const pricedBase = priceRows(inRankOrder(baseRows, input.productIds), ctx, now);
  const facetSource = query.onSale ? pricedBase.filter((p) => isOnSale(p.price)) : pricedBase;
  const priced = rows ? priceRows(inRankOrder(rows, input.productIds), ctx, now) : pricedBase;

  return {
    ...buildListingPage(priced, {
      onSale: query.onSale,
      priceMin: query.priceMin,
      priceMax: query.priceMax,
      sort: query.sort,
      page: query.page,
      pageSize: input.pageSize ?? LISTING_PAGE_SIZE,
      stockLowThreshold: settings.stockLowThreshold,
    }),
    facets: buildFacets(facetSource),
  };
}

/** Rows in the order of `rankedIds` (unchanged without it). */
function inRankOrder(rows: ListingRow[], rankedIds: readonly string[] | undefined): ListingRow[] {
  if (!rankedIds) return rows;
  const rank = new Map(rankedIds.map((id, i) => [id, i]));
  return [...rows].sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
}

export type ProductGridSource =
  | { source: "new" | "sale" | "featured" }
  | { source: "category"; categorySlug: string }
  | { source: "manual"; productIds: string[] };

/** Cards for a homepage product grid (newest first; manual keeps the given order). */
export async function getProductCards(
  spec: ProductGridSource & { limit: number },
  now: Date = new Date(),
): Promise<ProductCardData[]> {
  if (spec.source === "category") {
    const result = await listProducts({
      categorySlug: spec.categorySlug,
      now,
      pageSize: spec.limit,
    });
    return result?.items ?? [];
  }
  if (spec.source === "manual" && spec.productIds.length === 0) return [];

  const [ctx, settings, rows] = await Promise.all([
    getPricingContext(),
    getShopSettings(),
    loadCandidates({
      categoryIds: null,
      isNew: spec.source === "new",
      featured: spec.source === "featured",
      productIds: spec.source === "manual" ? [...spec.productIds] : null,
      sizes: [],
      colorIds: [],
      inStock: false,
    }),
  ]);

  let priced = priceRows(rows, ctx, now);
  if (spec.source === "sale") priced = priced.filter((p) => isOnSale(p.price));

  if (spec.source === "manual") {
    const order = new Map(spec.productIds.map((id, i) => [id, i]));
    return priced
      .sort((a, b) => (order.get(a.row.id) ?? 0) - (order.get(b.row.id) ?? 0))
      .slice(0, spec.limit)
      .map((p) => toProductCard(p, settings.stockLowThreshold));
  }
  return buildListingPage(priced, {
    onSale: false,
    priceMin: null,
    priceMax: null,
    sort: "novo",
    page: 1,
    pageSize: spec.limit,
    stockLowThreshold: settings.stockLowThreshold,
  }).items;
}
