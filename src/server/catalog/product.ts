import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { CACHE_TAGS, productTag } from "@/server/cache-tags";
import { db } from "@/server/db";
import { getPricingContext } from "@/server/pricing/context";
import { getShopSettings } from "@/server/settings";

import {
  buildCardView,
  buildProductView,
  type CategoryNode,
  type ProductCardRow,
  type ProductCardView,
  type ProductRow,
  type ProductView,
} from "./product-view";

export type { ProductCardView, ProductView };

const RELATED_LIMIT = 8;

const cardSelect = {
  id: true,
  slug: true,
  name: true,
  basePrice: true,
  categoryId: true,
  images: { orderBy: { position: "asc" }, take: 1, select: { url: true, alt: true } },
} as const;

// ---------------------------------------------------------------------------
// Uncached loaders (also used by integration tests: `"use cache"` needs Next)
// ---------------------------------------------------------------------------

/** A PUBLISHED product with everything the product page shows, or null. */
export async function loadProductRow(slug: string): Promise<ProductRow | null> {
  return db.product.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      composition: true,
      careInstructions: true,
      basePrice: true,
      seoTitle: true,
      seoDescription: true,
      categoryId: true,
      category: { select: { id: true, exchangeable: true } },
      sizeSystem: { select: { name: true } },
      colors: {
        orderBy: { position: "asc" },
        select: { color: { select: { id: true, name: true, hex: true } } },
      },
      images: {
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          url: true,
          alt: true,
          width: true,
          height: true,
          colorId: true,
          isVideo: true,
        },
      },
      variants: {
        select: {
          id: true,
          sku: true,
          stock: true,
          priceOverride: true,
          colorId: true,
          size: { select: { label: true, position: true } },
        },
      },
      bundleItems: {
        select: {
          bundle: {
            select: {
              id: true,
              name: true,
              price: true,
              active: true,
              startsAt: true,
              endsAt: true,
              items: {
                orderBy: { productId: "asc" },
                select: {
                  quantity: true,
                  product: {
                    select: {
                      ...cardSelect,
                      status: true,
                      variants: { select: { id: true, stock: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
}

export async function loadCategoryNodes(): Promise<CategoryNode[]> {
  return db.category.findMany({ select: { id: true, name: true, slug: true, parentId: true } });
}

/** Published products of the same category (featured and newest first), excluding one. */
export async function loadRelatedRows(
  categoryId: string,
  excludeId: string,
  limit = RELATED_LIMIT,
): Promise<ProductCardRow[]> {
  return db.product.findMany({
    where: {
      categoryId,
      status: "PUBLISHED",
      id: { not: excludeId },
      variants: { some: { stock: { gt: 0 } } },
    },
    orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }, { id: "asc" }],
    take: limit,
    select: cardSelect,
  });
}

// ---------------------------------------------------------------------------
// Cached reads. Rows only: prices are computed per request (see product-view.ts).
// ---------------------------------------------------------------------------

async function getProductRow(slug: string): Promise<ProductRow | null> {
  "use cache";
  cacheTag(CACHE_TAGS.products);
  // Bundles shown on the page are pricing data.
  cacheTag(CACHE_TAGS.pricing);
  // Short lifetime: stock shown on the page should be at most ~1 minute old.
  // Admin edits revalidate the tags; the final stock check is at checkout.
  cacheLife("minutes");
  const row = await loadProductRow(slug);
  if (row) cacheTag(productTag(row.id));
  return row;
}

async function getCategoryNodes(): Promise<CategoryNode[]> {
  "use cache";
  cacheTag(CACHE_TAGS.categories);
  cacheLife("hours");
  return loadCategoryNodes();
}

async function getRelatedRows(categoryId: string, excludeId: string): Promise<ProductCardRow[]> {
  "use cache";
  cacheTag(CACHE_TAGS.products);
  cacheLife("minutes");
  return loadRelatedRows(categoryId, excludeId);
}

/**
 * The product page model, or null when the slug is unknown or the product is
 * not PUBLISHED. `now` must be request time (call `connection()` first).
 */
export async function getProduct(slug: string, now: Date): Promise<ProductView | null> {
  const [row, categories, ctx, settings] = await Promise.all([
    getProductRow(slug),
    getCategoryNodes(),
    getPricingContext(),
    getShopSettings(),
  ]);
  if (!row) return null;
  return buildProductView(row, categories, ctx, settings, now);
}

/** Cached product row for metadata (no prices needed, no request time). */
export async function getProductMeta(slug: string) {
  const row = await getProductRow(slug);
  if (!row) return null;
  return {
    name: row.name,
    slug: row.slug,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    description: row.description,
    image: row.images.find((i) => !i.isVideo) ?? null,
  };
}

export async function getRelatedProducts(
  categoryId: string,
  excludeId: string,
  now: Date,
): Promise<ProductCardView[]> {
  const [rows, ctx] = await Promise.all([
    getRelatedRows(categoryId, excludeId),
    getPricingContext(),
  ]);
  return rows.map((r) => buildCardView(r, ctx, now));
}
