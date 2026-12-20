import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { CACHE_TAGS } from "@/server/cache-tags";
import { db } from "@/server/db";
import { SETTING_KEYS } from "@/server/settings-keys";

import { parseShopSettings, type ShopSettings } from "./settings-parse";

export type { ShopSettings };

/** Admin-editable shop settings with safe defaults. Cached; admin writes revalidate `settings`. */
export async function getShopSettings(): Promise<ShopSettings> {
  "use cache";
  cacheTag(CACHE_TAGS.settings);
  cacheLife("hours");

  const rows = await db.setting.findMany({
    where: { key: { in: Object.values(SETTING_KEYS) } },
    select: { key: true, value: true },
  });
  return parseShopSettings(Object.fromEntries(rows.map((r) => [r.key, r.value])));
}
