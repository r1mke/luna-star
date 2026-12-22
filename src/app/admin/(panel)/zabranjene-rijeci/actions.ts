"use server";

import { refresh, updateTag } from "next/cache";

import { requireAdmin } from "@/server/auth/guards";
import { createBannedWord, deleteBannedWord, updateBannedWord } from "@/server/admin/banned-words";
import { runAction } from "@/server/admin/catalog-action";
import { CACHE_TAGS } from "@/server/cache-tags";
import { byIdSchema } from "@/shared/schemas/admin-common";
import { bannedWordSchema, bannedWordUpdateSchema } from "@/shared/schemas/discount-admin";

/** The shop reads the list for JSON-LD and the product feed. */
function changed() {
  updateTag(CACHE_TAGS.bannedWords);
  refresh();
}

export async function createBannedWordAction(input: unknown) {
  await requireAdmin();
  return runAction(bannedWordSchema, input, async ({ word }) => {
    await createBannedWord(word);
    changed();
    return { message: "Riječ je dodana.", data: null };
  });
}

export async function updateBannedWordAction(input: unknown) {
  await requireAdmin();
  return runAction(bannedWordUpdateSchema, input, async ({ id, word }) => {
    await updateBannedWord(id, word);
    changed();
    return { message: "Riječ je sačuvana.", data: null };
  });
}

export async function deleteBannedWordAction(input: unknown) {
  await requireAdmin();
  return runAction(byIdSchema, input, async ({ id }) => {
    await deleteBannedWord(id);
    changed();
    return { message: "Riječ je obrisana.", data: null };
  });
}
