"use server";

import { hitAccountLimit } from "@/server/account/rate-limits";
import { setWishlist } from "@/server/account/wishlist";
import { getCurrentUser } from "@/server/auth/guards";
import { LIMITS } from "@/shared/limits";
import { setWishlistSchema } from "@/shared/schemas/account";

export type WishlistActionResult =
  { status: "OK" } | { status: "LOGIN_REQUIRED" } | { status: "ERROR"; message: string };

/**
 * Saves or removes a product. Answers LOGIN_REQUIRED instead of redirecting,
 * so the heart can send the customer back to the page they were on.
 */
export async function setWishlistAction(input: unknown): Promise<WishlistActionResult> {
  const user = await getCurrentUser();
  if (!user) return { status: "LOGIN_REQUIRED" };
  const parsed = setWishlistSchema.safeParse(input);
  if (!parsed.success) return { status: "ERROR", message: "Neispravan zahtjev." };
  if (!(await hitAccountLimit("wishlist", user.id))) {
    return { status: "ERROR", message: "Previše izmjena. Pokušajte ponovo za minutu." };
  }
  const result = await setWishlist(user.id, parsed.data.productId, parsed.data.wished);
  if (result === "OK") return { status: "OK" };
  return {
    status: "ERROR",
    message:
      result === "NOT_FOUND"
        ? "Artikal više nije u ponudi."
        : `Lista želja može imati najviše ${LIMITS.WISHLIST_MAX} artikala.`,
  };
}
