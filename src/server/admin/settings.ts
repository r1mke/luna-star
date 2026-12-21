import "server-only";

import { db } from "@/server/db";
import { SETTING_KEYS } from "@/server/settings-keys";
import { parseShopSettings, type ShopSettings } from "@/server/settings-parse";
import type { SettingsField, SettingsFormValues } from "@/shared/schemas/admin-settings";
import { settingSchema } from "@/shared/schemas/common";

const FIELD_KEYS: Record<SettingsField, string> = {
  kakanjFee: SETTING_KEYS.shippingKakanjFee,
  bihFee: SETTING_KEYS.shippingBihFee,
  freeShippingThreshold: SETTING_KEYS.shippingFreeThreshold,
  courierName: SETTING_KEYS.shippingCourierName,
  trackingUrl: SETTING_KEYS.shippingTrackingUrl,
  stockLowThreshold: SETTING_KEYS.stockLowThreshold,
  exchangeWindowDays: SETTING_KEYS.exchangeWindowDays,
  shopName: SETTING_KEYS.shopName,
  shopStreet: SETTING_KEYS.shopStreet,
  shopPostalCode: SETTING_KEYS.shopPostalCode,
  shopCity: SETTING_KEYS.shopCity,
  shopPhone: SETTING_KEYS.shopPhone,
  shopHours: SETTING_KEYS.shopHours,
  adminEmail: SETTING_KEYS.notificationsAdminEmail,
};

/** Current values straight from the database (the form must not show a cached state). */
export async function getSettingsForEdit(): Promise<ShopSettings> {
  const rows = await db.setting.findMany({
    where: { key: { in: Object.values(SETTING_KEYS) } },
    select: { key: true, value: true },
  });
  return parseShopSettings(Object.fromEntries(rows.map((r) => [r.key, r.value])));
}

/** Saves all settings together. The caller invalidates the `settings` cache tag. */
export async function saveSettings(values: SettingsFormValues): Promise<void> {
  const rows = (Object.keys(FIELD_KEYS) as SettingsField[]).map((field) =>
    settingSchema.parse({ key: FIELD_KEYS[field], value: String(values[field] ?? "") }),
  );
  await db.$transaction(
    rows.map(({ key, value }) =>
      db.setting.upsert({ where: { key }, create: { key, value }, update: { value } }),
    ),
  );
}
