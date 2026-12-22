import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { searchTokens, toPrefixTsQuery } from "@/domain/search-text";
import { Prisma } from "@/generated/prisma/client";
import { CACHE_TAGS } from "@/server/cache-tags";
import { db } from "@/server/db";
import { getPricingContext } from "@/server/pricing/context";

import { countByRootCategory } from "./category-tree";
import { getCategoryTree } from "./navigation";
import { buildCardView, type ProductCardRow, type ProductCardView } from "./product-view";

/**
 * Product search: Postgres full-text (prefix matching, ranked: name weight A,
 * description weight B) with an ILIKE fallback, PUBLISHED products only.
 *
 * Diacritics: the stored "searchVector" keeps č ć š ž đ, so "dzemper" would not
 * match it. Both sides are therefore folded the same way: the query in JS
 * (`searchTokens`, src/domain/search-text.ts) and the product text here in SQL
 * (`folded()`), and the vector is built from the folded text on the fly.
 * FOLLOW-UP (needs a migration): store the folded text in "searchVector" (or
 * enable `unaccent` + an immutable wrapper) so the GIN index is used again.
 * With the current catalog size (hundreds of products) a sequential scan is fine.
 *
 * Every user value is a bound parameter (`$queryRaw` tagged template); tokens
 * are additionally restricted to [a-z0-9].
 */

/** Suggestions while typing. */
export const SEARCH_RESULTS_LIMIT = 48;
/** Matches the results page filters, sorts and pages through. */
export const SEARCH_MATCHES_LIMIT = 500;

/** Same folding as `foldSearchText` for the letters that matter in Bosnian. */
function folded(column: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`replace(lower(replace(translate(${column}, 'ČĆŠŽčćšž', 'CCSZccsz'), 'Đ', 'dj')), 'đ', 'dj')`;
}

const NAME = folded(Prisma.raw(`p."name"`));
const DESCRIPTION = folded(Prisma.raw(`p."description"`));
const VECTOR = Prisma.sql`(setweight(to_tsvector('simple', ${NAME}), 'A') || setweight(to_tsvector('simple', ${DESCRIPTION}), 'B'))`;

/** Ranked ids of PUBLISHED products matching the tokens (uncached; used by tests). */
export async function searchProductIds(
  tokens: readonly string[],
  limit: number,
): Promise<string[]> {
  const tsquery = toPrefixTsQuery(tokens);
  if (tsquery === null) return [];
  const safeLimit = Math.max(1, Math.min(Math.trunc(limit), SEARCH_MATCHES_LIMIT));

  const ranked = await db.$queryRaw<{ id: string }[]>`
    SELECT p."id"
    FROM "Product" p, to_tsquery('simple', ${tsquery}) AS q
    WHERE p."status" = 'PUBLISHED' AND ${VECTOR} @@ q
    ORDER BY ts_rank(${VECTOR}, q) DESC, p."name" ASC
    LIMIT ${safeLimit}`;
  if (ranked.length > 0) return ranked.map((r) => r.id);

  // Fallback: every token as a substring of the folded name (mid-word matches,
  // e.g. "emper"). Tokens are [a-z0-9] only, so they contain no LIKE wildcards.
  const conditions = tokens
    .filter((t) => /^[a-z0-9]+$/.test(t))
    .map((t) => Prisma.sql`${NAME} LIKE ${`%${t}%`}`);
  if (conditions.length === 0) return [];
  const fallback = await db.$queryRaw<{ id: string }[]>`
    SELECT p."id" FROM "Product" p
    WHERE p."status" = 'PUBLISHED' AND ${Prisma.join(conditions, " AND ")}
    ORDER BY p."name" ASC
    LIMIT ${safeLimit}`;
  return fallback.map((r) => r.id);
}

/** Card rows for the ids, in the given (rank) order. */
export async function loadSearchRows(ids: readonly string[]): Promise<ProductCardRow[]> {
  if (ids.length === 0) return [];
  const rows = await db.product.findMany({
    where: { id: { in: [...ids] }, status: "PUBLISHED" },
    select: {
      id: true,
      slug: true,
      name: true,
      basePrice: true,
      categoryId: true,
      images: { orderBy: { position: "asc" }, take: 1, select: { url: true, alt: true } },
    },
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

async function cachedSearchRows(tokens: string[], limit: number): Promise<ProductCardRow[]> {
  "use cache";
  cacheTag(CACHE_TAGS.products);
  cacheLife("minutes");
  return loadSearchRows(await searchProductIds(tokens, limit));
}

/**
 * Search results with prices for `now` (request time). The query must already
 * be validated with `searchQuerySchema`.
 */
export async function searchProducts(
  query: string,
  { limit = SEARCH_RESULTS_LIMIT, now }: { limit?: number; now: Date },
): Promise<ProductCardView[]> {
  const tokens = searchTokens(query);
  if (tokens.length === 0) return [];
  const [rows, ctx] = await Promise.all([cachedSearchRows(tokens, limit), getPricingContext()]);
  return rows.map((r) => buildCardView(r, ctx, now));
}

async function cachedMatchIds(tokens: string[]): Promise<string[]> {
  "use cache";
  cacheTag(CACHE_TAGS.products);
  cacheLife("minutes");
  return searchProductIds(tokens, SEARCH_MATCHES_LIMIT);
}

/**
 * Ids of every product matching the query, best match first (up to
 * SEARCH_MATCHES_LIMIT). The query must already be validated with `searchQuerySchema`.
 */
export async function searchMatchIds(query: string): Promise<string[]> {
  const tokens = searchTokens(query);
  return tokens.length === 0 ? [] : cachedMatchIds(tokens);
}

/** How many of the matches fall under each top-level category (quick filter). */
export async function searchCategoryCounts(
  ids: readonly string[],
): Promise<{ slug: string; name: string; count: number }[]> {
  "use cache";
  cacheTag(CACHE_TAGS.products, CACHE_TAGS.categories);
  cacheLife("minutes");
  if (ids.length === 0) return [];
  const [tree, rows] = await Promise.all([
    getCategoryTree(),
    db.product.findMany({
      where: { id: { in: [...ids] }, status: "PUBLISHED" },
      select: { categoryId: true },
    }),
  ]);
  return countByRootCategory(
    tree,
    rows.map((r) => r.categoryId),
  );
}

/** Top-level visible categories, suggested when a search finds nothing. */
export async function getPopularCategories(): Promise<{ name: string; slug: string }[]> {
  "use cache";
  cacheTag(CACHE_TAGS.categories);
  cacheLife("hours");
  return db.category.findMany({
    where: { parentId: null, isVisible: true },
    orderBy: [{ position: "asc" }, { name: "asc" }],
    take: 8,
    select: { name: true, slug: true },
  });
}
