import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { CACHE_TAGS } from "@/server/cache-tags";
import { db } from "@/server/db";

/** Words that may not reach JSON-LD or product feeds. Cached; admin edits expire the tag. */
export async function getBannedWords(): Promise<string[]> {
  "use cache";
  cacheTag(CACHE_TAGS.bannedWords);
  cacheLife("hours");
  return (await db.bannedWord.findMany({ select: { word: true } })).map((r) => r.word);
}
