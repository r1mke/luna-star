"use server";

import { findCity } from "@/server/cities";
import { priceCartLines, type PricedCartDTO } from "@/server/orders/price-cart";
import { priceCartRequestSchema } from "@/shared/schemas/checkout";

/**
 * Prices the browser's cart on the server (read-only). The client sends only
 * variant ids, quantities and optionally the chosen city; the zone comes from
 * the database.
 */
export async function priceCartAction(input: unknown): Promise<PricedCartDTO> {
  const parsed = priceCartRequestSchema.safeParse(input);
  if (!parsed.success) return priceCartLines([]);
  const city = parsed.data.cityId ? await findCity(parsed.data.cityId) : null;
  return priceCartLines(parsed.data.lines, { zone: city?.zone ?? null });
}
