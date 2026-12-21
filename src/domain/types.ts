/**
 * Shared domain vocabulary. The string values are identical to the Prisma/DB
 * enums, so values can be passed between layers without mapping.
 */

export const ORDER_STATUSES = [
  "NEW",
  "CONFIRMED",
  "PACKED",
  "SHIPPED",
  "DELIVERED",
  "PARTIALLY_RETURNED",
  "RETURNED",
  "CANCELLED",
  "REFUSED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const EXCHANGE_TYPES = ["EXCHANGE", "RETURN"] as const;
export type ExchangeType = (typeof EXCHANGE_TYPES)[number];

export const EXCHANGE_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "ITEM_RECEIVED",
  "NEW_SHIPMENT_SENT",
  "REFUNDED",
  "COMPLETED",
  "EXPIRED",
] as const;
export type ExchangeStatus = (typeof EXCHANGE_STATUSES)[number];

export const EXCHANGE_REASONS = [
  "WRONG_SIZE",
  "NOT_SUITABLE",
  "DAMAGED",
  "WRONG_ITEM",
  "OTHER",
] as const;
export type ExchangeReason = (typeof EXCHANGE_REASONS)[number];

export const DISCOUNT_KINDS = ["CAMPAIGN", "WEEKLY"] as const;
export type DiscountKind = (typeof DISCOUNT_KINDS)[number];

export const DISCOUNT_VALUE_TYPES = ["PERCENT", "FIXED"] as const;
export type DiscountValueType = (typeof DISCOUNT_VALUE_TYPES)[number];

export const DISCOUNT_SCOPES = ["ALL", "CATEGORIES", "PRODUCTS"] as const;
export type DiscountScope = (typeof DISCOUNT_SCOPES)[number];

export const SHIPPING_ZONES = ["KAKANJ", "BIH"] as const;
export type ShippingZone = (typeof SHIPPING_ZONES)[number];

export const RETURN_CONDITIONS = ["RESTOCK", "WRITE_OFF"] as const;
export type ReturnCondition = (typeof RETURN_CONDITIONS)[number];

/** Bosnian UI labels. */
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  NEW: "Nova",
  CONFIRMED: "Potvrđena",
  PACKED: "Spakovana",
  SHIPPED: "Poslana",
  DELIVERED: "Isporučena",
  PARTIALLY_RETURNED: "Djelimično vraćena",
  RETURNED: "Vraćena",
  CANCELLED: "Otkazana",
  REFUSED: "Odbijena pri preuzimanju",
};

export const EXCHANGE_STATUS_LABELS: Record<ExchangeStatus, string> = {
  PENDING: "Na čekanju",
  APPROVED: "Odobreno",
  REJECTED: "Odbijeno",
  ITEM_RECEIVED: "Artikal primljen",
  NEW_SHIPMENT_SENT: "Nova pošiljka poslana",
  REFUNDED: "Novac vraćen",
  COMPLETED: "Završeno",
  EXPIRED: "Isteklo",
};

export const EXCHANGE_REASON_LABELS: Record<ExchangeReason, string> = {
  WRONG_SIZE: "Pogrešna veličina",
  NOT_SUITABLE: "Ne odgovara mi",
  DAMAGED: "Oštećeno",
  WRONG_ITEM: "Pogrešan artikal",
  OTHER: "Drugo",
};

export const EXCHANGE_TYPE_LABELS: Record<ExchangeType, string> = {
  EXCHANGE: "Zamjena",
  RETURN: "Povrat",
};

export const RETURN_CONDITION_LABELS: Record<ReturnCondition, string> = {
  RESTOCK: "Vraća se na zalihu",
  WRITE_OFF: "Otpis",
};
