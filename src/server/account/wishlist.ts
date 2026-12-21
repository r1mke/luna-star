import "server-only";

import { buildCardView, type ProductCardView } from "@/server/catalog/product-view";
import { db } from "@/server/db";
import { getPricingContext } from "@/server/pricing/context";
import { LIMITS } from "@/shared/limits";

import { lockUser } from "./lock-user";

/** Ids of the customer's saved products (published only), for the hearts in the shop. */
export async function getWishlistIds(userId: string): Promise<string[]> {
  const rows = await db.wishlistItem.findMany({
    where: { userId, product: { status: "PUBLISHED" } },
    select: { productId: true },
  });
  return rows.map((r) => r.productId);
}

/** Saved products that are still published, newest first, priced for `now`. */
export async function getWishlist(userId: string, now: Date): Promise<ProductCardView[]> {
  const [rows, ctx] = await Promise.all([
    db.wishlistItem.findMany({
      where: { userId, product: { status: "PUBLISHED" } },
      orderBy: [{ createdAt: "desc" }, { productId: "asc" }],
      select: {
        product: {
          select: {
            id: true,
            slug: true,
            name: true,
            basePrice: true,
            categoryId: true,
            images: {
              where: { isVideo: false },
              orderBy: { position: "asc" },
              take: 1,
              select: { url: true, alt: true },
            },
          },
        },
      },
    }),
    getPricingContext(),
  ]);
  return rows.map((r) => buildCardView(r.product, ctx, now));
}

export type SetWishlistResult = "OK" | "NOT_FOUND" | "LIMIT_REACHED";

/** Idempotently saves or removes a product. */
export async function setWishlist(
  userId: string,
  productId: string,
  wished: boolean,
): Promise<SetWishlistResult> {
  if (!wished) {
    await db.wishlistItem.deleteMany({ where: { userId, productId } });
    return "OK";
  }
  return db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const product = await tx.product.count({ where: { id: productId, status: "PUBLISHED" } });
    if (product === 0) return "NOT_FOUND";
    const others = await tx.wishlistItem.count({
      where: { userId, productId: { not: productId } },
    });
    if (others >= LIMITS.WISHLIST_MAX) return "LIMIT_REACHED";
    await tx.wishlistItem.createMany({ data: [{ userId, productId }], skipDuplicates: true });
    return "OK";
  });
}
