/** Stock display helpers (pure). Stock changes themselves are atomic DB updates in src/server. */

export type StockBadge = "OUT_OF_STOCK" | "LAST_PIECES";

/** In stock but at or below the "last pieces" threshold. */
export function isLowStock(stock: number, threshold: number): boolean {
  return stock > 0 && stock <= threshold;
}

/** Badge for a product from the total stock of all its variants. */
export function stockBadge(totalStock: number, threshold: number): StockBadge | null {
  if (totalStock <= 0) return "OUT_OF_STOCK";
  if (totalStock <= threshold) return "LAST_PIECES";
  return null;
}

/**
 * Sizes that have stock in at least one variant, deduplicated, in the order the
 * variants are given (the caller passes them sorted by the size type order).
 * Variants without a size (bags, perfumes) are skipped.
 */
export function availableSizes(
  variants: readonly { size: string | null; stock: number }[],
): string[] {
  const sizes: string[] = [];
  for (const variant of variants) {
    if (variant.size === null || variant.stock <= 0) continue;
    if (!sizes.includes(variant.size)) sizes.push(variant.size);
  }
  return sizes;
}
