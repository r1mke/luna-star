import "server-only";

import { bundleSaving, periodPhase } from "@/domain/discount-admin";
import { db } from "@/server/db";
import type { Tx } from "@/server/stock";
import { formatKM } from "@/shared/format";
import { LIMITS } from "@/shared/limits";
import type { BundleFormData } from "@/shared/schemas/discount-admin";

import { CatalogError } from "./catalog-action";
import { resolveSlug } from "./products";
import { removeUnusedImages } from "./products-images";

export const BUNDLE_MESSAGES = {
  missing: "Komplet više ne postoji.",
  productMissing: "Neki proizvod više ne postoji ili je arhiviran.",
  tooExpensive: (sum: number) =>
    `Cijena kompleta mora biti niža od zbira pojedinačnih cijena (${formatKM(sum)}).`,
  hasOrders: "Komplet se ne može obrisati jer postoji u narudžbama. Isključite ga.",
} as const;

/** The package price is checked against current database prices, never the client's sum. */
async function assertCheaper(tx: Tx, data: BundleFormData): Promise<void> {
  const products = await tx.product.findMany({
    where: { id: { in: data.items.map((i) => i.productId) }, status: { not: "ARCHIVED" } },
    select: { id: true, basePrice: true },
  });
  const prices = new Map(products.map((p) => [p.id, p.basePrice]));
  const items = data.items.map((item) => {
    const price = prices.get(item.productId);
    if (price === undefined) throw new CatalogError(BUNDLE_MESSAGES.productMissing, "items");
    return { price, quantity: item.quantity };
  });
  const { sum, saving } = bundleSaving(items, data.price);
  if (saving <= 0) throw new CatalogError(BUNDLE_MESSAGES.tooExpensive(sum), "price");
}

const takenSlugs = (tx: Tx, exceptId?: string) => async (base: string) =>
  (
    await tx.bundle.findMany({
      where: { slug: { startsWith: base.slice(0, LIMITS.SLUG_MAX - 6) }, id: { not: exceptId } },
      select: { slug: true },
    })
  ).map((b) => b.slug);

export async function createBundle(data: BundleFormData): Promise<{ id: string }> {
  return db.$transaction(async (tx) => {
    await assertCheaper(tx, data);
    const slug = await resolveSlug(data.slug, data.name, "komplet", takenSlugs(tx));
    const { items, ...row } = data;
    return tx.bundle.create({
      data: { ...row, slug, items: { create: items } },
      select: { id: true },
    });
  });
}

export async function updateBundle(id: string, data: BundleFormData): Promise<{ slug: string }> {
  const { slug, oldImage } = await db.$transaction(async (tx) => {
    const current = await tx.bundle.findUnique({ where: { id }, select: { imageUrl: true } });
    if (!current) throw new CatalogError(BUNDLE_MESSAGES.missing);
    await assertCheaper(tx, data);
    const slug = await resolveSlug(data.slug, data.name, "komplet", takenSlugs(tx, id));
    const { items, ...row } = data;
    await tx.bundle.update({
      where: { id },
      data: { ...row, slug, items: { deleteMany: {}, create: items } },
      select: { id: true },
    });
    return { slug, oldImage: current.imageUrl };
  });
  if (oldImage && oldImage !== data.imageUrl) await removeUnusedImages([oldImage]);
  return { slug };
}

export async function setBundleActive(id: string, active: boolean): Promise<void> {
  await db.bundle.update({ where: { id }, data: { active }, select: { id: true } });
}

/** Sold bundles stay (orders refer to them); they can only be switched off. */
export async function deleteBundle(id: string): Promise<void> {
  const { imageUrl } = await db.$transaction(async (tx) => {
    if ((await tx.orderItem.count({ where: { bundleId: id } })) > 0) {
      throw new CatalogError(BUNDLE_MESSAGES.hasOrders);
    }
    return tx.bundle.delete({ where: { id }, select: { imageUrl: true } });
  });
  if (imageUrl) await removeUnusedImages([imageUrl]);
}

export async function listAdminBundles(now: Date) {
  const rows = await db.bundle.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      price: true,
      active: true,
      startsAt: true,
      endsAt: true,
      imageUrl: true,
      items: {
        orderBy: { productId: "asc" },
        select: {
          quantity: true,
          product: { select: { name: true, basePrice: true, status: true } },
        },
      },
    },
  });
  return rows.map(({ items, ...row }) => ({
    ...row,
    phase: periodPhase(row, now),
    products: items.map((i) => (i.quantity > 1 ? `${i.quantity}× ` : "") + i.product.name),
    ...bundleSaving(
      items.map((i) => ({ price: i.product.basePrice, quantity: i.quantity })),
      row.price,
    ),
    /** The shop hides a bundle while any of its products is not published. */
    allPublished: items.every((i) => i.product.status === "PUBLISHED"),
  }));
}
export type AdminBundle = Awaited<ReturnType<typeof listAdminBundles>>[number];

export async function getAdminBundle(id: string) {
  return db.bundle.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      price: true,
      imageUrl: true,
      active: true,
      startsAt: true,
      endsAt: true,
      items: { orderBy: { productId: "asc" }, select: { productId: true, quantity: true } },
    },
  });
}
