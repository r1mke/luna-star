import "server-only";

import {
  bannedWordHits,
  describeBannedWords,
  type BannedWordHit,
  type ProductTexts,
} from "@/domain/banned-words";
import { db } from "@/server/db";
import type { Tx } from "@/server/stock";

import { CatalogError } from "./catalog-action";

/** Rules shared by every module that writes products, their variants and images. */

export const PRODUCT_MESSAGES = {
  missing: "Proizvod više ne postoji.",
  slugTaken: "Ova adresa je zauzeta. Odaberite drugu ili ostavite prazno.",
  sizeSystemLocked:
    "Tip veličina se ne može mijenjati dok proizvod ima boje i veličine. Prvo uklonite boje.",
  noVariants: "Prije objave dodajte bar jednu boju s veličinama.",
  hasOrders: "Proizvod se ne može obrisati jer postoji u narudžbama. Arhivirajte ga.",
  inBundle: "Proizvod se ne može obrisati jer je dio kompleta. Prvo ga uklonite iz kompleta.",
  banned: (hits: readonly BannedWordHit[]) =>
    `Objavljen proizvod ne smije sadržavati zabranjene riječi: ${describeBannedWords(hits)}. Uklonite ih, a ako je proizvod već objavljen, prvo ga vratite u nacrt.`,
} as const;

/**
 * Serializes admin writes to one product (texts vs. publishing vs. images).
 * NO KEY UPDATE does not block customers' orders, which only reference the row.
 */
export async function lockProduct(tx: Tx, id: string): Promise<void> {
  const rows = await tx.$queryRaw<unknown[]>`
    SELECT 1 FROM "Product" WHERE "id" = ${id} FOR NO KEY UPDATE`;
  if (rows.length === 0) throw new CatalogError(PRODUCT_MESSAGES.missing);
}

export async function loadBannedWords(client: Pick<Tx, "bannedWord"> = db): Promise<string[]> {
  const rows = await client.bannedWord.findMany({
    orderBy: { word: "asc" },
    select: { word: true },
  });
  return rows.map((r) => r.word);
}

export const PRODUCT_TEXT_SELECT = {
  name: true,
  slug: true,
  description: true,
  seoTitle: true,
  seoDescription: true,
  composition: true,
  careInstructions: true,
  images: { select: { alt: true } },
} as const;

type TextRow = Record<Exclude<keyof ProductTexts, "imageAlts">, string | null> & {
  name: string;
  images: { alt: string }[];
};

export const toTexts = (row: TextRow): ProductTexts => ({
  name: row.name,
  slug: row.slug,
  description: row.description,
  seoTitle: row.seoTitle,
  seoDescription: row.seoDescription,
  composition: row.composition,
  careInstructions: row.careInstructions,
  imageAlts: row.images.map((i) => i.alt),
});

/**
 * Refuses when a product that is (or becomes) PUBLISHED breaks a publishing
 * rule. Call it at the end of every transaction that changes the product,
 * after `lockProduct`; other statuses are not checked.
 */
export async function assertPublishable(tx: Tx, id: string): Promise<void> {
  const product = await tx.product.findUniqueOrThrow({
    where: { id },
    select: { status: true, _count: { select: { variants: true } }, ...PRODUCT_TEXT_SELECT },
  });
  if (product.status !== "PUBLISHED") return;
  const hits = bannedWordHits(toTexts(product), await loadBannedWords(tx));
  if (hits.length > 0) throw new CatalogError(PRODUCT_MESSAGES.banned(hits));
  if (product._count.variants === 0) throw new CatalogError(PRODUCT_MESSAGES.noVariants);
}
