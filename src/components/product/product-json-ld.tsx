import { JsonLd } from "@/components/json-ld";
import { findBannedWords } from "@/domain/banned-words";
import { absoluteUrl } from "@/server/absolute-url";
import type { ProductView } from "@/server/catalog/product-view";
import { getBannedWords } from "@/server/seo/banned-words";
import { breadcrumbJsonLd, productJsonLd } from "@/server/seo/json-ld";
import type { ShopSettings } from "@/server/settings-parse";

import { categoryHref, productHref } from "./links";

/** Product, offers and breadcrumb for search engines. */
export async function ProductJsonLd({
  product,
  settings,
}: {
  product: ProductView;
  settings: ShopSettings;
}) {
  const breadcrumb = breadcrumbJsonLd(
    [
      ...product.breadcrumb.map((c) => ({ name: c.name, path: categoryHref(c.slug) })),
      { name: product.name, path: productHref(product.slug) },
    ],
    absoluteUrl,
  );
  const data = productJsonLd(product, settings, absoluteUrl);
  // CLAUDE.md rule 8: publishing already refuses banned words, but the list can grow later.
  const text = JSON.stringify([data, breadcrumb]);
  if (findBannedWords(text, await getBannedWords()).length > 0) return null;
  return (
    <>
      <JsonLd data={data} />
      <JsonLd data={breadcrumb} />
    </>
  );
}
