import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";

import { absoluteUrl } from "@/server/absolute-url";
import { CACHE_TAGS } from "@/server/cache-tags";
import { getCategoryTree } from "@/server/catalog/navigation";
import { db } from "@/server/db";
import { getPricingContext } from "@/server/pricing/context";
import { getBannedWords } from "@/server/seo/banned-words";
import { buildProductFeed, type FeedRow } from "@/server/seo/product-feed";
import { getShopSettings } from "@/server/settings";

async function getFeedRows(categoryIds: string[]): Promise<FeedRow[]> {
  "use cache";
  cacheTag(CACHE_TAGS.products);
  cacheLife("minutes");
  return db.product.findMany({
    where: { status: "PUBLISHED", categoryId: { in: categoryIds } },
    orderBy: { id: "asc" },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      basePrice: true,
      categoryId: true,
      images: {
        where: { isVideo: false },
        orderBy: { position: "asc" },
        select: { url: true, alt: true, colorId: true },
      },
      variants: {
        orderBy: { sku: "asc" },
        select: {
          sku: true,
          stock: true,
          priceOverride: true,
          color: { select: { id: true, name: true } },
          size: { select: { label: true } },
        },
      },
    },
  });
}

/** Product feed for Google Merchant Center and the Meta catalog (public data only). */
export async function GET(): Promise<Response> {
  // Weekly discounts switch at midnight: prices are computed per request, rows are cached.
  await connection();
  const categories = Object.values((await getCategoryTree()).bySlug);
  const [rows, ctx, bannedWords, settings] = await Promise.all([
    getFeedRows(categories.map((c) => c.id).sort()),
    getPricingContext(),
    getBannedWords(),
    getShopSettings(),
  ]);
  const feed = buildProductFeed({
    rows,
    categories,
    ctx,
    bannedWords,
    shippingFee: settings.shipping.bihFee,
    url: absoluteUrl,
    now: new Date(),
  });
  return new Response(feed, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
