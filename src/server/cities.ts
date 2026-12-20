import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import type { ShippingZone } from "@/domain";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { CACHE_TAGS } from "@/server/cache-tags";
import { db } from "@/server/db";

export type CityOption = { id: string; name: string; postalCode: string; zone: ShippingZone };

const citySelect = { id: true, name: true, postalCode: true, zone: true } as const;

/**
 * All cities for the checkout select, alphabetically. Cached; shipping zones
 * are shop settings, so admin edits revalidate the `settings` tag.
 */
export async function getCities(): Promise<CityOption[]> {
  "use cache";
  cacheTag(CACHE_TAGS.settings);
  cacheLife("days");

  return db.city.findMany({
    select: citySelect,
    orderBy: [{ name: "asc" }, { postalCode: "asc" }],
  });
}

/**
 * Uncached lookup of one city: the server's source of truth for the shipping
 * zone (the client only sends the id). Pass the transaction client when
 * pricing an order.
 */
export async function findCity(
  id: string,
  client: Prisma.TransactionClient | PrismaClient = db,
): Promise<CityOption | null> {
  return client.city.findUnique({ where: { id }, select: citySelect });
}
