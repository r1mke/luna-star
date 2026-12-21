import "server-only";

import { moveItem, type MoveDirection } from "@/domain/ordering";
import { buildSku } from "@/domain/slug";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { OutOfStockError, adjustStock, type Tx } from "@/server/stock";
import { LIMITS } from "@/shared/limits";
import type { StockChanges } from "@/shared/schemas/product-admin";

import { CatalogError } from "./catalog-action";
import { removeUnusedImages } from "./products-images";
import { assertPublishable, lockProduct } from "./products-rules";

/** Colours, sizes and stock of a product. */

export const VARIANT_MESSAGES = {
  colorExists: "Ova boja je već dodana.",
  colorMissing: "Boja nije dodana ovom proizvodu.",
  colorHasOrders:
    "Boja se ne može ukloniti jer je bilo narudžbi. Postavite zalihu na 0 da se više ne prodaje.",
  variantHasOrders:
    "Veličina se ne može ukloniti jer je bilo narudžbi. Postavite zalihu na 0 da se više ne prodaje.",
  noSizes: "Odabrani tip veličina nema nijednu veličinu. Dodajte ih u Kategorije → Veličine.",
  wrongSize: "Veličina ne pripada tipu veličina ovog proizvoda.",
  exists: "Ova veličina već postoji.",
  shortStock: (names: string[]) =>
    `Zaliha se u međuvremenu smanjila (stigla je narudžba): ${names.join(", ")}. Ništa nije sačuvano – provjerite novo stanje.`,
  tooMuch: `Zaliha može biti najviše ${LIMITS.STOCK_MAX} komada.`,
} as const;

/**
 * Deletes variants that were never ordered or used in an exchange, together
 * with their manual stock ledger. The foreign keys (RESTRICT) stop an order
 * that arrives between the check and the delete.
 */
export async function deleteVariants(
  tx: Tx,
  where: Prisma.VariantWhereInput,
  refusal: string,
): Promise<void> {
  const ids = (await tx.variant.findMany({ where, select: { id: true } })).map((v) => v.id);
  if (ids.length === 0) return;
  const [orders, exchanges] = [
    await tx.orderItem.count({ where: { variantId: { in: ids } } }),
    await tx.exchangeRequestItem.count({ where: { newVariantId: { in: ids } } }),
  ];
  if (orders + exchanges > 0) throw new CatalogError(refusal);
  try {
    await tx.stockMovement.deleteMany({
      where: { variantId: { in: ids }, orderId: null, exchangeRequestId: null },
    });
    await tx.variant.deleteMany({ where: { id: { in: ids } } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      throw new CatalogError(refusal);
    }
    throw error;
  }
}

async function createVariants(
  tx: Tx,
  product: { id: string; name: string },
  color: { id: string; name: string },
  sizes: readonly { id: string; label: string }[],
): Promise<void> {
  // One short transaction at a time generates SKUs, so two admins can't pick the same one.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('mavistar.sku'))`;
  const data: Prisma.VariantCreateManyInput[] = [];
  for (const size of sizes) {
    const parts = { productName: product.name, colorName: color.name, sizeLabel: size.label };
    const base = buildSku(parts, []);
    const taken = await tx.variant.findMany({
      where: { sku: { startsWith: base.slice(0, LIMITS.SKU_MAX - 6) } },
      select: { sku: true },
    });
    const sku = buildSku(parts, [...taken.map((v) => v.sku), ...data.map((v) => v.sku)]);
    data.push({ productId: product.id, colorId: color.id, sizeId: size.id, sku });
  }
  await tx.variant.createMany({ data });
}

/** Adds a colour with every size of the product's size system (stock 0). */
export async function addProductColor(productId: string, colorId: string): Promise<void> {
  await db.$transaction(async (tx) => {
    await lockProduct(tx, productId);
    const [product, color, last, existing] = [
      await tx.product.findUniqueOrThrow({
        where: { id: productId },
        select: {
          id: true,
          name: true,
          sizeSystem: {
            select: { sizes: { orderBy: { position: "asc" }, select: { id: true, label: true } } },
          },
        },
      }),
      await tx.color.findUniqueOrThrow({
        where: { id: colorId },
        select: { id: true, name: true },
      }),
      await tx.productColor.aggregate({ where: { productId }, _max: { position: true } }),
      await tx.productColor.count({ where: { productId, colorId } }),
    ];
    if (existing > 0) throw new CatalogError(VARIANT_MESSAGES.colorExists);
    if (product.sizeSystem.sizes.length === 0) throw new CatalogError(VARIANT_MESSAGES.noSizes);
    await tx.productColor.create({
      data: { productId, colorId, position: (last._max.position ?? -1) + 1 },
    });
    await createVariants(tx, product, color, product.sizeSystem.sizes);
  });
}

/** Removes a colour with its sizes and photos, unless it was ever ordered. */
export async function removeProductColor(productId: string, colorId: string): Promise<void> {
  const urls = await db.$transaction(async (tx) => {
    await lockProduct(tx, productId);
    const where = { productId, colorId };
    await deleteVariants(tx, where, VARIANT_MESSAGES.colorHasOrders);
    const images = await tx.productImage.findMany({ where, select: { url: true } });
    await tx.productImage.deleteMany({ where });
    const { count } = await tx.productColor.deleteMany({ where });
    if (count === 0) throw new CatalogError(VARIANT_MESSAGES.colorMissing);
    await assertPublishable(tx, productId);
    return images.map((i) => i.url);
  });
  await removeUnusedImages(urls);
}

/** Display order of colours on the product page. */
export async function moveProductColor(
  productId: string,
  colorId: string,
  direction: MoveDirection,
): Promise<void> {
  await db.$transaction(async (tx) => {
    await lockProduct(tx, productId);
    const colors = await tx.productColor.findMany({
      where: { productId },
      orderBy: [{ position: "asc" }, { colorId: "asc" }],
      select: { colorId: true },
    });
    const order = moveItem(
      colors.map((c) => c.colorId),
      colorId,
      direction,
    );
    for (const [position, id] of (order ?? []).entries()) {
      await tx.productColor.update({
        where: { productId_colorId: { productId, colorId: id } },
        data: { position },
      });
    }
  });
}

/** Adds one missing size to a colour (e.g. a size added to the system later). */
export async function addVariant(
  productId: string,
  colorId: string,
  sizeId: string,
): Promise<void> {
  await db.$transaction(async (tx) => {
    await lockProduct(tx, productId);
    const [link, size, existing] = [
      await tx.productColor.findUnique({
        where: { productId_colorId: { productId, colorId } },
        select: {
          color: { select: { id: true, name: true } },
          product: { select: { id: true, name: true, sizeSystemId: true } },
        },
      }),
      await tx.size.findUnique({
        where: { id: sizeId },
        select: { id: true, label: true, systemId: true },
      }),
      await tx.variant.count({ where: { productId, colorId, sizeId } }),
    ];
    if (!link) throw new CatalogError(VARIANT_MESSAGES.colorMissing);
    if (!size || size.systemId !== link.product.sizeSystemId) {
      throw new CatalogError(VARIANT_MESSAGES.wrongSize);
    }
    if (existing > 0) throw new CatalogError(VARIANT_MESSAGES.exists);
    await createVariants(tx, link.product, link.color, [size]);
  });
}

/** Removes one size of a colour, unless it was ever ordered. Returns the product id. */
export async function removeVariant(id: string): Promise<string> {
  return db.$transaction(async (tx) => {
    const { productId } = await tx.variant.findUniqueOrThrow({
      where: { id },
      select: { productId: true },
    });
    await lockProduct(tx, productId);
    await deleteVariants(tx, { id }, VARIANT_MESSAGES.variantHasOrders);
    await assertPublishable(tx, productId);
    return productId;
  });
}

/**
 * Applies stock CHANGES through `adjustStock` (atomic, with a ledger row
 * each). All or nothing: when a decrease no longer fits because an order
 * took the pieces, nothing is saved. Returns the new stock per variant.
 */
export async function applyStockChanges(
  { productId, note, changes }: StockChanges,
  actorUserId: string,
): Promise<Record<string, number>> {
  // Same lock order as `reserveStock`, so an order and an edit never deadlock.
  const sorted = [...changes].sort((a, b) => (a.variantId < b.variantId ? -1 : 1));
  const variants = await db.variant.findMany({
    where: { productId, id: { in: sorted.map((c) => c.variantId) } },
    select: { id: true, color: { select: { name: true } }, size: { select: { label: true } } },
  });
  if (variants.length !== sorted.length) {
    throw new CatalogError("Neke veličine više ne postoje. Osvježite stranicu.");
  }
  const names = new Map(variants.map((v) => [v.id, `${v.color.name} ${v.size.label}`]));
  const label = (id: string) => names.get(id) ?? id;

  return db.$transaction(
    async (tx) => {
      const result: Record<string, number> = {};
      for (const { variantId, delta } of sorted) {
        try {
          result[variantId] = await adjustStock(
            tx,
            variantId,
            delta,
            actorUserId,
            note ?? undefined,
          );
        } catch (error) {
          if (error instanceof OutOfStockError) {
            throw new CatalogError(VARIANT_MESSAGES.shortStock(error.variantIds.map(label)));
          }
          // The CHECK constraint guards the upper bound.
          if (delta > 0 && String(error).includes("Variant_stock_check")) {
            throw new CatalogError(VARIANT_MESSAGES.tooMuch);
          }
          throw error;
        }
      }
      return result;
    },
    { timeout: 20_000 },
  );
}
