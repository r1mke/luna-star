import { describe, expect, it } from "vitest";

import * as domain from "./index";
import {
  EXCHANGE_REASON_LABELS,
  EXCHANGE_REASONS,
  EXCHANGE_STATUS_LABELS,
  EXCHANGE_STATUSES,
  EXCHANGE_TYPE_LABELS,
  EXCHANGE_TYPES,
  ORDER_STATUS_LABELS,
  ORDER_STATUSES,
  RETURN_CONDITION_LABELS,
  RETURN_CONDITIONS,
} from "./types";

describe("enum values and labels", () => {
  it("label maps cover exactly the enum values", () => {
    expect(Object.keys(ORDER_STATUS_LABELS)).toEqual([...ORDER_STATUSES]);
    expect(Object.keys(EXCHANGE_STATUS_LABELS)).toEqual([...EXCHANGE_STATUSES]);
    expect(Object.keys(EXCHANGE_REASON_LABELS)).toEqual([...EXCHANGE_REASONS]);
    expect(Object.keys(EXCHANGE_TYPE_LABELS)).toEqual([...EXCHANGE_TYPES]);
    expect(Object.keys(RETURN_CONDITION_LABELS)).toEqual([...RETURN_CONDITIONS]);
  });

  it("uses the agreed Bosnian labels", () => {
    expect(ORDER_STATUS_LABELS.REFUSED).toBe("Odbijena pri preuzimanju");
    expect(ORDER_STATUS_LABELS.PARTIALLY_RETURNED).toBe("Djelimično vraćena");
    expect(EXCHANGE_STATUS_LABELS.NEW_SHIPMENT_SENT).toBe("Nova pošiljka poslana");
    expect(EXCHANGE_REASON_LABELS.NOT_SUITABLE).toBe("Ne odgovara mi");
  });

  it("re-exports the public API from index", () => {
    expect(typeof domain.priceCart).toBe("function");
    expect(typeof domain.shippingFee).toBe("function");
    expect(typeof domain.canTransition).toBe("function");
    expect(typeof domain.checkEligibility).toBe("function");
    expect(typeof domain.stockBadge).toBe("function");
    expect(typeof domain.sarajevoWeekday).toBe("function");
    expect(domain.DomainError).toBeDefined();
    expect(domain.SHIPPING_ZONES).toEqual(["KAKANJ", "BIH"]);
  });
});
