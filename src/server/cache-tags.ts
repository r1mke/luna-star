/**
 * Cache tags for `"use cache"` data. Every admin mutation calls
 * `revalidateTag(tag)` for what it changed; shop reads tag their cached data.
 * One central list so writers and readers can't drift apart.
 */
export const CACHE_TAGS = {
  /** Discounts, bundles and category tree (everything pricing depends on). */
  pricing: "pricing",
  settings: "settings",
  categories: "categories",
  /** All product listings; plus a per-product tag from `productTag()`. */
  products: "products",
  homepage: "homepage",
  bannedWords: "banned-words",
} as const;

export const productTag = (productId: string) => `product:${productId}`;
