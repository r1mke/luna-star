/**
 * Keys of the admin-editable `Setting` rows (seeded with defaults in
 * prisma/seed). Keys are lower-case with dots/underscores to satisfy
 * `settingSchema` in src/shared/schemas/common.ts. Money values are feninga.
 */
export const SETTING_KEYS = {
  shippingKakanjFee: "shipping.kakanj_fee",
  shippingBihFee: "shipping.bih_fee",
  /** Free shipping from this subtotal (feninga); empty = disabled. */
  shippingFreeThreshold: "shipping.free_threshold",
  shippingCourierName: "shipping.courier_name",
  /** Tracking link template with {{trackingNumber}}; empty until the courier is confirmed. */
  shippingTrackingUrl: "shipping.tracking_url",
  stockLowThreshold: "stock.low_threshold",
  exchangeWindowDays: "exchange.window_days",
  shopName: "shop.name",
  shopStreet: "shop.street",
  shopPostalCode: "shop.postal_code",
  shopCity: "shop.city",
  shopPhone: "shop.phone",
  shopHours: "shop.hours",
  /** Where admin notifications (new order, new exchange request) go; empty until configured. */
  notificationsAdminEmail: "notifications.admin_email",
} as const;

export type SettingKey = (typeof SETTING_KEYS)[keyof typeof SETTING_KEYS];
