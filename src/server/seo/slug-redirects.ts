import type { SlugKind } from "@/generated/prisma/client";
import { db } from "@/server/db";
import type { Tx } from "@/server/stock";

/** A live address always wins: forget an old one that pointed elsewhere. */
export async function claimSlug(tx: Tx, kind: SlugKind, slug: string): Promise<void> {
  await tx.slugRedirect.deleteMany({ where: { kind, slug } });
}

/** Call in the transaction that renames a product or category. */
export async function recordSlugChange(
  tx: Tx,
  { kind, id, from, to }: { kind: SlugKind; id: string; from: string; to: string },
): Promise<void> {
  if (from === to) return;
  await claimSlug(tx, kind, to);
  const target =
    kind === "PRODUCT" ? { productId: id, categoryId: null } : { productId: null, categoryId: id };
  await tx.slugRedirect.upsert({
    where: { kind_slug: { kind, slug: from } },
    create: { kind, slug: from, ...target },
    update: target,
  });
}

export type SlugLookup =
  { status: "live" } | { status: "moved"; slug: string } | { status: "gone" };

/** Used by the proxy, which can still answer with a real 308 or 404 (a streamed page cannot). */
export async function lookupSlug(kind: SlugKind, slug: string): Promise<SlugLookup> {
  if (kind === "PRODUCT") {
    const live = await db.product.count({ where: { slug, status: "PUBLISHED" } });
    if (live > 0) return { status: "live" };
  } else if ((await db.category.count({ where: { slug, isVisible: true } })) > 0) {
    return { status: "live" };
  }
  const old = await db.slugRedirect.findUnique({
    where: { kind_slug: { kind, slug } },
    select: {
      product: { select: { slug: true, status: true } },
      category: { select: { slug: true, isVisible: true } },
    },
  });
  if (old?.product?.status === "PUBLISHED") return { status: "moved", slug: old.product.slug };
  if (old?.category?.isVisible) return { status: "moved", slug: old.category.slug };
  return { status: "gone" };
}
