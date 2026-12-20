/** Shipping fee and order total. Amounts in integer feninga. */
import { DomainError } from "./errors";
import { assertAmount } from "./money";
import type { ShippingZone } from "./types";

export interface ShippingSettings {
  /** Fee for the KAKANJ zone (direct delivery by the shop). */
  kakanjFee: number;
  /** Fee for the rest of BiH (courier). */
  bihFee: number;
  /** Items total at or above which shipping is free; null = never free. */
  freeShippingThreshold: number | null;
}

/** Placeholder defaults (docs/01-analiza.md §8, §10): Kakanj free, rest of BiH 10 KM. */
export const DEFAULT_SHIPPING_SETTINGS: ShippingSettings = {
  kakanjFee: 0,
  bihFee: 1000,
  freeShippingThreshold: null,
};

export function shippingFee({
  zone,
  itemsTotal,
  settings,
}: {
  zone: ShippingZone;
  itemsTotal: number;
  settings: ShippingSettings;
}): number {
  assertAmount(itemsTotal, "itemsTotal");
  assertAmount(settings.kakanjFee, "kakanjFee");
  assertAmount(settings.bihFee, "bihFee");
  if (settings.freeShippingThreshold !== null) {
    assertAmount(settings.freeShippingThreshold, "freeShippingThreshold");
    if (itemsTotal >= settings.freeShippingThreshold) return 0;
  }
  switch (zone) {
    case "KAKANJ":
      return settings.kakanjFee;
    case "BIH":
      return settings.bihFee;
    default:
      throw new DomainError("INVALID_ZONE", `unknown shipping zone ${String(zone)}`);
  }
}

/** The zone comes from the city the customer selected at checkout. */
export function zoneForCity(city: { zone: ShippingZone }): ShippingZone {
  return city.zone;
}

export function orderTotal(itemsTotal: number, fee: number): number {
  assertAmount(itemsTotal, "itemsTotal");
  assertAmount(fee, "shippingFee");
  return itemsTotal + fee;
}
