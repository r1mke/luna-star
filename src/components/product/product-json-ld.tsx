import type { ProductView } from "@/server/catalog/product-view";

/**
 * Hook for the Product + Offer and BreadcrumbList JSON-LD.
 * TODO(F6): render <script type="application/ld+json"> here: `brand` is always
 * "Mavi Star" (never a name from BannedWord), price in BAM from `finalPrice`,
 * availability from variant stock. Already mounted on the product page.
 */
export function ProductJsonLd({ product }: { product: ProductView }) {
  void product;
  return null;
}
