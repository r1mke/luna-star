import { describe, expect, it } from "vitest";

import * as D from "@/domain/types";
import * as P from "@/generated/prisma/enums";

/**
 * The pure domain (src/domain) and the database (Prisma enums) must use the
 * exact same values; otherwise mapping DB rows to domain inputs silently breaks.
 */
const pairs: [string, readonly string[], Record<string, string>][] = [
  ["OrderStatus", D.ORDER_STATUSES, P.OrderStatus],
  ["ExchangeType", D.EXCHANGE_TYPES, P.ExchangeType],
  ["ExchangeStatus", D.EXCHANGE_STATUSES, P.ExchangeStatus],
  ["ExchangeReason", D.EXCHANGE_REASONS, P.ExchangeReason],
  ["DiscountKind", D.DISCOUNT_KINDS, P.DiscountKind],
  ["DiscountValueType", D.DISCOUNT_VALUE_TYPES, P.DiscountValueType],
  ["DiscountScope", D.DISCOUNT_SCOPES, P.DiscountScope],
  ["ShippingZone", D.SHIPPING_ZONES, P.ShippingZone],
  ["ReturnCondition", D.RETURN_CONDITIONS, P.ReturnCondition],
];

describe("domain enums match database enums", () => {
  it.each(pairs)("%s", (_name, domain, prisma) => {
    expect([...domain].sort()).toEqual(Object.values(prisma).sort());
  });
});
