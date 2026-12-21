"use server";

import { refresh } from "next/cache";

import { requireAdmin } from "@/server/auth/guards";
import { createBannedWord, deleteBannedWord, updateBannedWord } from "@/server/admin/banned-words";
import { runAction } from "@/server/admin/catalog-action";
import { byIdSchema } from "@/shared/schemas/admin-common";
import { bannedWordSchema, bannedWordUpdateSchema } from "@/shared/schemas/discount-admin";

// The shop never reads this list, so there is no cache tag to expire: only the page refreshes.

export async function createBannedWordAction(input: unknown) {
  await requireAdmin();
  return runAction(bannedWordSchema, input, async ({ word }) => {
    await createBannedWord(word);
    refresh();
    return { message: "Riječ je dodana.", data: null };
  });
}

export async function updateBannedWordAction(input: unknown) {
  await requireAdmin();
  return runAction(bannedWordUpdateSchema, input, async ({ id, word }) => {
    await updateBannedWord(id, word);
    refresh();
    return { message: "Riječ je sačuvana.", data: null };
  });
}

export async function deleteBannedWordAction(input: unknown) {
  await requireAdmin();
  return runAction(byIdSchema, input, async ({ id }) => {
    await deleteBannedWord(id);
    refresh();
    return { message: "Riječ je obrisana.", data: null };
  });
}
