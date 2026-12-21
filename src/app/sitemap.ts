import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";

import { absoluteUrl } from "@/server/absolute-url";
import { CACHE_TAGS } from "@/server/cache-tags";
import { categoryHref, getCategoryTree } from "@/server/catalog/navigation";
import { db } from "@/server/db";

const PAGES = [
  "/",
  "/novo",
  "/akcija",
  "/kontakt",
  "/dostava-i-placanje",
  "/zamjena-i-povrat",
  "/tabela-velicina",
  "/poklon-bonovi",
  "/uslovi-koristenja",
  "/privatnost",
];

/** Published products in visible categories, every visible category and the static pages. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheTag(CACHE_TAGS.products, CACHE_TAGS.categories);
  cacheLife("hours");

  const { bySlug } = await getCategoryTree();
  const categories = Object.values(bySlug);
  const products = await db.product.findMany({
    where: { status: "PUBLISHED", categoryId: { in: categories.map((c) => c.id) } },
    orderBy: { publishedAt: "desc" },
    select: { slug: true, updatedAt: true },
  });
  return [
    ...PAGES.map((path) => ({ url: absoluteUrl(path) })),
    ...categories.map((c) => ({ url: absoluteUrl(categoryHref(c.slug)) })),
    ...products.map((p) => ({
      url: absoluteUrl(`/proizvod/${p.slug}`),
      lastModified: p.updatedAt,
    })),
  ];
}
