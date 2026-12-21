import "server-only";

import { db } from "@/server/db";

import { CatalogError } from "./catalog-action";

export const BANNED_WORD_MESSAGES = { exists: "Ova riječ je već na listi." } as const;

async function assertFree(word: string, exceptId?: string): Promise<void> {
  if ((await db.bannedWord.count({ where: { word, id: { not: exceptId } } })) > 0) {
    throw new CatalogError(BANNED_WORD_MESSAGES.exists, "word");
  }
}

export async function createBannedWord(word: string): Promise<void> {
  await assertFree(word);
  await db.bannedWord.create({ data: { word } });
}

export async function updateBannedWord(id: string, word: string): Promise<void> {
  await assertFree(word, id);
  await db.bannedWord.update({ where: { id }, data: { word } });
}

export async function deleteBannedWord(id: string): Promise<void> {
  await db.bannedWord.delete({ where: { id } });
}

export async function listBannedWords() {
  return db.bannedWord.findMany({ orderBy: { word: "asc" }, select: { id: true, word: true } });
}
