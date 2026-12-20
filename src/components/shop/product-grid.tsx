import { cn } from "@/components/ui";
import type { ProductCardData } from "@/server/catalog/listing";

import { ProductCard, ProductCardSkeleton } from "./product-card";

/** "full": no sidebar (2/3/4 columns). "sidebar": next to the filter column (2/3/3/4). */
export type GridLayout = "full" | "sidebar";

const LAYOUT: Record<GridLayout, string> = {
  full: "grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6",
  sidebar: "grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 xl:grid-cols-4 lg:gap-x-6",
};

export function ProductGrid({
  products,
  layout = "full",
  eager = 0,
}: {
  products: ProductCardData[];
  layout?: GridLayout;
  /** Number of leading cards whose images load eagerly (first row). */
  eager?: number;
}) {
  return (
    <ul className={cn("grid", LAYOUT[layout])} data-testid="product-grid">
      {products.map((product, i) => (
        <li key={product.id}>
          <ProductCard product={product} priority={i < eager} />
        </li>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({
  count = 8,
  layout = "full",
}: {
  count?: number;
  layout?: GridLayout;
}) {
  return (
    <div className={cn("grid", LAYOUT[layout])} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}
