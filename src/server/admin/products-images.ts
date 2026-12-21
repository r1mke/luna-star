import "server-only";

import { moveItem, type MoveDirection } from "@/domain/ordering";
import { db } from "@/server/db";
import type { Tx } from "@/server/stock";
import { removeStoredImage, storeImage } from "@/server/uploads";
import { LIMITS } from "@/shared/limits";

import { CatalogError } from "./catalog-action";
import { assertPublishable, lockProduct } from "./products-rules";

/** Product photos per colour (`colorId` null = shown for every colour). */

export const IMAGE_MESSAGES = {
  tooMany: `Najviše ${LIMITS.PRODUCT_IMAGES_PER_COLOR_MAX} fotografija po boji.`,
  missing: "Fotografija više ne postoji. Osvježite stranicu.",
  color: "Boja nije dodana ovom proizvodu.",
} as const;

/** Deletes stored files that nothing in the database points to any more. */
export async function removeUnusedImages(urls: readonly string[]): Promise<void> {
  for (const url of new Set(urls)) {
    const [row] = await db.$queryRaw<{ used: boolean }[]>`
      SELECT EXISTS (SELECT 1 FROM "ProductImage" WHERE "url" = ${url})
          OR EXISTS (SELECT 1 FROM "Bundle" WHERE "imageUrl" = ${url})
          OR EXISTS (SELECT 1 FROM "Category" WHERE "imageUrl" = ${url})
          OR EXISTS (SELECT 1 FROM "HomepageSection" WHERE position(${url} in "config"::text) > 0)
          AS used`;
    if (!row?.used) await removeStoredImage(url);
  }
}

async function assertRoom(tx: Tx, productId: string, colorId: string | null): Promise<void> {
  if (colorId !== null) {
    const known = await tx.productColor.count({ where: { productId, colorId } });
    if (known === 0) throw new CatalogError(IMAGE_MESSAGES.color);
  }
  const count = await tx.productImage.count({ where: { productId, colorId } });
  if (count >= LIMITS.PRODUCT_IMAGES_PER_COLOR_MAX) throw new CatalogError(IMAGE_MESSAGES.tooMany);
}

/** Stores the photo and appends it to the gallery; the alt text defaults to name + colour. */
export async function addProductImage(
  productId: string,
  colorId: string | null,
  file: Blob,
): Promise<{ id: string; url: string }> {
  const product = await db.product.findUnique({
    where: { id: productId },
    select: { name: true },
  });
  if (!product) throw new CatalogError("Proizvod više ne postoji.");
  await assertRoom(db, productId, colorId); // cheap refusal before the upload
  const color = colorId
    ? await db.color.findUnique({ where: { id: colorId }, select: { name: true } })
    : null;

  const stored = await storeImage(file);
  try {
    return await db.$transaction(async (tx) => {
      await lockProduct(tx, productId);
      await assertRoom(tx, productId, colorId);
      const last = await tx.productImage.aggregate({
        where: { productId },
        _max: { position: true },
      });
      const image = await tx.productImage.create({
        data: {
          productId,
          colorId,
          ...stored,
          alt: [product.name, color?.name.toLowerCase()]
            .filter(Boolean)
            .join(", ")
            .slice(0, LIMITS.IMAGE_ALT_MAX),
          position: (last._max.position ?? -1) + 1,
        },
        select: { id: true, url: true },
      });
      await assertPublishable(tx, productId);
      return image;
    });
  } catch (error) {
    await removeStoredImage(stored.url);
    throw error;
  }
}

/** Loads the image's product and locks it; the image row is stable afterwards. */
async function lockImage(tx: Tx, id: string) {
  const find = () =>
    tx.productImage.findUnique({
      where: { id },
      select: { productId: true, colorId: true, url: true },
    });
  const first = await find();
  if (!first) throw new CatalogError(IMAGE_MESSAGES.missing);
  await lockProduct(tx, first.productId);
  const image = await find();
  if (!image) throw new CatalogError(IMAGE_MESSAGES.missing);
  return image;
}

/** Each function returns the product id for cache invalidation. */
export async function updateImageAlt(id: string, alt: string): Promise<string> {
  return db.$transaction(async (tx) => {
    const { productId } = await lockImage(tx, id);
    await tx.productImage.update({ where: { id }, data: { alt } });
    await assertPublishable(tx, productId);
    return productId;
  });
}

/** Swaps the photo with its neighbour of the same colour and renumbers the gallery. */
export async function moveImage(id: string, direction: MoveDirection): Promise<string> {
  return db.$transaction(async (tx) => {
    const { productId, colorId } = await lockImage(tx, id);
    const images = await tx.productImage.findMany({
      where: { productId },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: { id: true, colorId: true },
    });
    const order = moveItem(
      images.map((i) => i.id),
      id,
      direction,
      images.filter((i) => i.colorId === colorId).map((i) => i.id),
    );
    for (const [position, imageId] of (order ?? []).entries()) {
      await tx.productImage.update({ where: { id: imageId }, data: { position } });
    }
    return productId;
  });
}

export async function deleteImage(id: string): Promise<string> {
  const image = await db.$transaction(async (tx) => {
    const found = await lockImage(tx, id);
    await tx.productImage.delete({ where: { id } });
    return found;
  });
  await removeUnusedImages([image.url]);
  return image.productId;
}
