import { getWishlistIds } from "@/server/account/wishlist";
import { getCurrentUser } from "@/server/auth/guards";

/**
 * Saved product ids of the signed-in customer (empty for guests), for the
 * hearts on cached shop pages. A GET route rather than a server action:
 * actions run one at a time and would hold up cart pricing.
 */
export async function GET() {
  const user = await getCurrentUser();
  const ids = user ? await getWishlistIds(user.id) : [];
  return Response.json({ ids }, { headers: { "Cache-Control": "private, no-store" } });
}
