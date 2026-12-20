import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import type { Bundle, Discount } from "@/domain";
import { CACHE_TAGS } from "@/server/cache-tags";
import { db } from "@/server/db";

import { buildAncestorMap, toDomainBundle, toDomainDiscount } from "./map";

export type PricingContext = {
  discounts: Discount[];
  bundles: Bundle[];
  /** categoryId → [itself, parent, …] (pass as `categoryIds` to the domain). */
  ancestors: Record<string, string[]>;
};

/**
 * Everything the domain needs to price products, loaded once and cached.
 * Includes inactive/future discounts on purpose: the domain decides what is
 * active for a given `now`, so the cache never has to expire at midnight.
 * Admin writes to discounts, bundles or categories call
 * `revalidateTag(CACHE_TAGS.pricing)`.
 *
 * Usage (server only):
 *   const ctx = await getPricingContext();
 *   priceCart({ cart, discounts: ctx.discounts, bundles: ctx.bundles, now: new Date() });
 */
export async function getPricingContext(): Promise<PricingContext> {
  "use cache";
  cacheTag(CACHE_TAGS.pricing);
  cacheLife("hours");

  const [discounts, bundles, categories] = await Promise.all([
    db.discount.findMany({
      where: { OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] },
      select: {
        id: true,
        label: true,
        kind: true,
        valueType: true,
        value: true,
        scope: true,
        startsAt: true,
        endsAt: true,
        weekdays: true,
        active: true,
        categories: { select: { categoryId: true } },
        products: { select: { productId: true } },
      },
    }),
    db.bundle.findMany({
      where: { OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] },
      select: {
        id: true,
        name: true,
        price: true,
        active: true,
        startsAt: true,
        endsAt: true,
        items: { select: { productId: true, quantity: true } },
      },
    }),
    db.category.findMany({ select: { id: true, parentId: true } }),
  ]);

  return {
    discounts: discounts.map(toDomainDiscount),
    bundles: bundles.map(toDomainBundle),
    ancestors: buildAncestorMap(categories),
  };
}
