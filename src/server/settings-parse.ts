import { SETTING_KEYS } from "@/server/settings-keys";

export type ShopSettings = {
  shipping: {
    kakanjFee: number;
    bihFee: number;
    freeShippingThreshold: number | null;
    courierName: string;
    /** Contains {{trackingNumber}}; empty when unknown. */
    trackingUrl: string;
  };
  stockLowThreshold: number;
  exchangeWindowDays: number;
  shop: {
    name: string;
    street: string;
    postalCode: string;
    city: string;
    phone: string;
    hours: string;
  };
  adminNotificationEmail: string;
};

const int = (raw: string | undefined, fallback: number): number => {
  if (raw === undefined || raw.trim() === "") return fallback;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= 0 ? n : fallback;
};

/** Pure: raw key/value rows → typed settings. Invalid or missing values fall back to defaults. */
export function parseShopSettings(raw: Record<string, string>): ShopSettings {
  const k = SETTING_KEYS;
  const threshold = raw[k.shippingFreeThreshold]?.trim();
  return {
    shipping: {
      kakanjFee: int(raw[k.shippingKakanjFee], 0),
      bihFee: int(raw[k.shippingBihFee], 1000),
      freeShippingThreshold: threshold ? int(threshold, 0) || null : null,
      courierName: raw[k.shippingCourierName] ?? "EuroExpress",
      trackingUrl: raw[k.shippingTrackingUrl] ?? "",
    },
    stockLowThreshold: int(raw[k.stockLowThreshold], 3),
    exchangeWindowDays: int(raw[k.exchangeWindowDays], 14),
    shop: {
      name: raw[k.shopName] ?? "Mavi Star",
      street: raw[k.shopStreet] ?? "Branilaca bb, Sunce 2",
      postalCode: raw[k.shopPostalCode] ?? "72240",
      city: raw[k.shopCity] ?? "Kakanj",
      phone: raw[k.shopPhone] ?? "062 888 929",
      hours: raw[k.shopHours] ?? "Pon–sub: 09–19 h",
    },
    adminNotificationEmail: raw[k.notificationsAdminEmail] ?? "",
  };
}
