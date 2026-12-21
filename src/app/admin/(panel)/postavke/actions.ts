"use server";

import { refresh, updateTag } from "next/cache";

import type { AdminFormState } from "@/components/admin/form-state";
import { saveSettings } from "@/server/admin/settings";
import { requireAdmin } from "@/server/auth/guards";
import { CACHE_TAGS } from "@/server/cache-tags";
import { invalidInput } from "@/server/orders/admin-action";
import { settingsFormSchema } from "@/shared/schemas/admin-settings";

export async function saveSettingsAction(
  _prev: AdminFormState,
  form: FormData,
): Promise<AdminFormState> {
  await requireAdmin({ role: "OWNER" });
  const parsed = settingsFormSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalidInput(parsed.error);
  await saveSettings(parsed.data);
  // Expire at once: checkout must use the new shipping fee with the next request.
  updateTag(CACHE_TAGS.settings);
  refresh();
  return { status: "success", message: "Postavke su spremljene." };
}
