"use server";

import { headers } from "next/headers";

import { searchProducts } from "@/server/catalog/search";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { searchQuerySchema } from "@/shared/schemas/search";
import { SEARCH_SUGGEST_LIMIT } from "@/shared/search-config";

export type SearchSuggestion = {
  slug: string;
  name: string;
  imageUrl: string | null;
  price: number;
  finalPrice: number;
};

export type SuggestResult = { ok: true; items: SearchSuggestion[] } | { ok: false; error: string };

/** Search box suggestions (≤ 6). Public: validated and rate-limited per IP. */
export async function suggestProducts(query: unknown): Promise<SuggestResult> {
  const parsed = searchQuerySchema.safeParse(query);
  if (!parsed.success) return { ok: true, items: [] };

  const rl = await rateLimit(`search-suggest:${clientIp(await headers())}`, {
    limit: 60,
    windowMs: 60_000,
  });
  if (!rl.ok) return { ok: false, error: "Previše zahtjeva. Pokušajte ponovo za minutu." };

  const results = await searchProducts(parsed.data, {
    limit: SEARCH_SUGGEST_LIMIT,
    now: new Date(),
  });
  return {
    ok: true,
    items: results.map(({ slug, name, imageUrl, price, finalPrice }) => ({
      slug,
      name,
      imageUrl,
      price,
      finalPrice,
    })),
  };
}
