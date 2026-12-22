import "server-only";

import { bannedWordHits, type BannedWordHit } from "@/domain/banned-words";
import { slugify, uniqueSlug } from "@/domain/slug";
import { db } from "@/server/db";
import { claimSlug, recordSlugChange } from "@/server/seo/slug-redirects";
import type { Tx } from "@/server/stock";
import { LIMITS } from "@/shared/limits";
import type { ProductFormData, ProductStatus } from "@/shared/schemas/product-admin";

import { CatalogError } from "./catalog-action";
import { deleteVariants } from "./products-variants";
import { removeUnusedImages } from "./products-images";
import {
  PRODUCT_MESSAGES,
  PRODUCT_TEXT_SELECT,
  assertPublishable,
  loadBannedWords,
  lockProduct,
  toTexts,
} from "./products-rules";

/** Product writes: create, edit, status and delete. Variants and images have their own modules. */

/** The slug typed by the admin (must be free) or a unique one generated from the name. */
export async function resolveSlug(
  requested: string | null,
  name: string,
  fallback: string,
  findTaken: (prefix: string) => Promise<string[]>,
): Promise<string> {
  const base = requested ?? (slugify(name, LIMITS.SLUG_MAX) || fallback);
  const taken = await findTaken(base);
  if (requested !== null) {
    if (taken.includes(requested)) throw new CatalogError(PRODUCT_MESSAGES.slugTaken, "slug");
    return requested;
  }
  return uniqueSlug(base, taken, LIMITS.SLUG_MAX);
}

/** Taken slugs that could collide with `base` or its numbered versions. */
const takenProductSlugs = (tx: Tx, exceptId?: string) => async (base: string) =>
  (
    await tx.product.findMany({
      // Shortened prefix: a numbered slug may cut the end of a very long base.
      where: { slug: { startsWith: base.slice(0, LIMITS.SLUG_MAX - 6) }, id: { not: exceptId } },
      select: { slug: true },
    })
  ).map((p) => p.slug);

/** Form data → columns; the slug is resolved separately. */
function toRow(data: ProductFormData, slug: string) {
  const { price, ...rest } = data;
  return { ...rest, slug, basePrice: price };
}

/** New products always start as a draft; colours, stock and photos are added next. */
export async function createProduct(data: ProductFormData): Promise<{ id: string; slug: string }> {
  return db.$transaction(async (tx) => {
    const slug = await resolveSlug(data.slug, data.name, "proizvod", takenProductSlugs(tx));
    await claimSlug(tx, "PRODUCT", slug);
    return tx.product.create({
      data: { ...toRow(data, slug), status: "DRAFT" },
      select: { id: true, slug: true },
    });
  });
}

export async function updateProduct(id: string, data: ProductFormData): Promise<{ slug: string }> {
  return db.$transaction(async (tx) => {
    await lockProduct(tx, id);
    const current = await tx.product.findUniqueOrThrow({
      where: { id },
      select: {
        slug: true,
        publishedAt: true,
        sizeSystemId: true,
        _count: { select: { variants: true } },
      },
    });
    if (current.sizeSystemId !== data.sizeSystemId && current._count.variants > 0) {
      throw new CatalogError(PRODUCT_MESSAGES.sizeSystemLocked, "sizeSystemId");
    }
    const slug = await resolveSlug(data.slug, data.name, "proizvod", takenProductSlugs(tx, id));
    await tx.product.update({ where: { id }, data: toRow(data, slug) });
    // An address nobody could have seen yet needs no redirect.
    if (current.publishedAt) {
      await recordSlugChange(tx, { kind: "PRODUCT", id, from: current.slug, to: slug });
    } else {
      await claimSlug(tx, "PRODUCT", slug);
    }
    await assertPublishable(tx, id);
    return { slug };
  });
}

export async function setProductStatus(id: string, status: ProductStatus): Promise<void> {
  await db.$transaction(async (tx) => {
    await lockProduct(tx, id);
    await tx.product.update({ where: { id }, data: { status } });
    if (status === "PUBLISHED") {
      // "Novo" is sorted by the first publication; publishing again keeps the date.
      await tx.product.updateMany({
        where: { id, publishedAt: null },
        data: { publishedAt: new Date() },
      });
    }
    await assertPublishable(tx, id);
  });
}

/** Only for products that were never ordered; everything else is archived. */
export async function deleteProduct(id: string): Promise<void> {
  const urls = await db.$transaction(async (tx) => {
    await lockProduct(tx, id);
    const [orders, bundles, images] = [
      await tx.orderItem.count({ where: { productId: id } }),
      await tx.bundleItem.count({ where: { productId: id } }),
      await tx.productImage.findMany({ where: { productId: id }, select: { url: true } }),
    ];
    if (orders > 0) throw new CatalogError(PRODUCT_MESSAGES.hasOrders);
    if (bundles > 0) throw new CatalogError(PRODUCT_MESSAGES.inBundle);
    await deleteVariants(tx, { productId: id }, PRODUCT_MESSAGES.hasOrders);
    await tx.product.delete({ where: { id } });
    return images.map((i) => i.url);
  });
  await removeUnusedImages(urls);
}

/** Published products that contain a banned word (e.g. after the list was extended). */
export async function findPublishedWithBannedWords(): Promise<
  { id: string; name: string; hits: BannedWordHit[] }[]
> {
  const [words, products] = await Promise.all([
    loadBannedWords(),
    db.product.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { name: "asc" },
      select: { id: true, ...PRODUCT_TEXT_SELECT },
    }),
  ]);
  return products.flatMap((product) => {
    const hits = bannedWordHits(toTexts(product), words);
    return hits.length > 0 ? [{ id: product.id, name: product.name, hits }] : [];
  });
}
