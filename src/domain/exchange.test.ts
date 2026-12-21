import { describe, expect, it } from "vitest";

import { isDomainError } from "./errors";
import {
  assertExchangeTransition,
  canTransitionExchange,
  checkEligibility,
  ELIGIBILITY_MESSAGES,
  type EligibilityItem,
  exchangeDeadline,
  isReasonAllowed,
  reservationCutoff,
  reservationDeadline,
  nextExchangeStatuses,
  refundAmount,
  validateDecision,
} from "./exchange";
import {
  EXCHANGE_REASONS,
  EXCHANGE_STATUSES,
  EXCHANGE_TYPES,
  type ExchangeStatus,
  type ExchangeType,
} from "./types";

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return isDomainError(error) ? error.code : "NOT_DOMAIN_ERROR";
  }
  return undefined;
}

const ALLOWED: Record<ExchangeType, ReadonlyArray<[ExchangeStatus, ExchangeStatus]>> = {
  EXCHANGE: [
    ["PENDING", "APPROVED"],
    ["PENDING", "REJECTED"],
    ["APPROVED", "ITEM_RECEIVED"],
    ["APPROVED", "EXPIRED"],
    ["ITEM_RECEIVED", "NEW_SHIPMENT_SENT"],
    ["NEW_SHIPMENT_SENT", "COMPLETED"],
  ],
  RETURN: [
    ["PENDING", "APPROVED"],
    ["PENDING", "REJECTED"],
    ["APPROVED", "ITEM_RECEIVED"],
    ["ITEM_RECEIVED", "REFUNDED"],
    ["REFUNDED", "COMPLETED"],
  ],
};

const MATRIX = EXCHANGE_TYPES.flatMap((type) =>
  EXCHANGE_STATUSES.flatMap((from) =>
    EXCHANGE_STATUSES.map(
      (to) => [type, from, to, ALLOWED[type].some(([f, t]) => f === from && t === to)] as const,
    ),
  ),
);

describe("exchange state machine (full matrix)", () => {
  it.each(MATRIX)("%s: %s → %s allowed=%s", (type, from, to, allowed) => {
    expect(canTransitionExchange(type, from, to)).toBe(allowed);
    expect(nextExchangeStatuses(type, from).includes(to)).toBe(allowed);
    if (allowed) {
      expect(() => assertExchangeTransition(type, from, to)).not.toThrow();
    } else {
      expect(codeOf(() => assertExchangeTransition(type, from, to))).toBe("INVALID_TRANSITION");
    }
  });

  it("has 128 pairs", () => {
    expect(MATRIX).toHaveLength(128);
  });
});

describe("reservation", () => {
  it("lasts 14 days and expires exactly at the deadline", () => {
    const approvedAt = new Date("2026-12-01T10:00:00Z");
    const deadline = reservationDeadline(approvedAt);
    expect(deadline).toEqual(new Date("2026-12-15T10:00:00Z"));
    expect(reservationCutoff(deadline)).toEqual(approvedAt);
  });
});

describe("validateDecision", () => {
  it("requires a message when rejecting", () => {
    expect(codeOf(() => validateDecision({ decision: "REJECT", message: "" }))).toBe(
      "REJECTION_MESSAGE_REQUIRED",
    );
    expect(codeOf(() => validateDecision({ decision: "REJECT", message: "   \n" }))).toBe(
      "REJECTION_MESSAGE_REQUIRED",
    );
    expect(codeOf(() => validateDecision({ decision: "REJECT", message: null }))).toBe(
      "REJECTION_MESSAGE_REQUIRED",
    );
  });

  it("trims the message", () => {
    expect(validateDecision({ decision: "REJECT", message: "  Artikal je nošen. " })).toEqual({
      decision: "REJECT",
      message: "Artikal je nošen.",
    });
  });

  it("message is optional when approving", () => {
    expect(validateDecision({ decision: "APPROVE", message: undefined })).toEqual({
      decision: "APPROVE",
      message: null,
    });
    expect(validateDecision({ decision: "APPROVE", message: " Hvala " }).message).toBe("Hvala");
  });
});

describe("checkEligibility", () => {
  const deliveredAt = new Date("2026-12-01T10:00:00Z");
  const items: EligibilityItem[] = [
    { orderItemId: "i1", quantity: 2, alreadyRequestedQuantity: 0, categoryExchangeable: true },
    { orderItemId: "i2", quantity: 1, alreadyRequestedQuantity: 1, categoryExchangeable: true },
    { orderItemId: "i3", quantity: 1, alreadyRequestedQuantity: 0, categoryExchangeable: false },
  ];
  const base = {
    orderStatus: "DELIVERED" as const,
    deliveredAt,
    now: new Date("2026-12-05T10:00:00Z"),
    items,
    requested: [{ orderItemId: "i1", quantity: 1 }],
    reason: "WRONG_SIZE" as const,
  };

  it("ok within the window", () => {
    expect(checkEligibility(base)).toEqual({ ok: true });
    expect(checkEligibility({ ...base, orderStatus: "PARTIALLY_RETURNED" })).toEqual({ ok: true });
  });

  it.each(["NEW", "CONFIRMED", "PACKED", "SHIPPED", "RETURNED", "CANCELLED", "REFUSED"] as const)(
    "NOT_DELIVERED for %s",
    (orderStatus) => {
      expect(checkEligibility({ ...base, orderStatus })).toEqual({
        ok: false,
        reason: "NOT_DELIVERED",
      });
    },
  );

  it("NOT_DELIVERED when deliveredAt is missing", () => {
    expect(checkEligibility({ ...base, deliveredAt: null })).toEqual({
      ok: false,
      reason: "NOT_DELIVERED",
    });
  });

  it("window: deadline = deliveredAt + 14 days, exclusive", () => {
    expect(exchangeDeadline(deliveredAt)).toEqual(new Date("2026-12-15T10:00:00Z"));
    const at = (iso: string) => checkEligibility({ ...base, now: new Date(iso) });
    expect(at("2026-12-15T09:59:59.999Z")).toEqual({ ok: true });
    expect(at("2026-12-15T10:00:00Z")).toEqual({ ok: false, reason: "WINDOW_EXPIRED" });
  });

  it("supports a custom window", () => {
    expect(
      checkEligibility({ ...base, now: new Date("2026-12-20T10:00:00Z"), windowDays: 30 }),
    ).toEqual({ ok: true });
    expect(codeOf(() => exchangeDeadline(deliveredAt, 0))).toBe("INVALID_QUANTITY");
  });

  it("NOTHING_SELECTED for empty or zero-quantity selections", () => {
    expect(checkEligibility({ ...base, requested: [] })).toEqual({
      ok: false,
      reason: "NOTHING_SELECTED",
    });
    expect(checkEligibility({ ...base, requested: [{ orderItemId: "i1", quantity: 0 }] })).toEqual({
      ok: false,
      reason: "NOTHING_SELECTED",
    });
  });

  it("QUANTITY_EXCEEDED counts earlier requests and duplicate lines", () => {
    expect(checkEligibility({ ...base, requested: [{ orderItemId: "i1", quantity: 3 }] })).toEqual({
      ok: false,
      reason: "QUANTITY_EXCEEDED",
    });
    expect(checkEligibility({ ...base, requested: [{ orderItemId: "i2", quantity: 1 }] })).toEqual({
      ok: false,
      reason: "QUANTITY_EXCEEDED",
    });
    expect(
      checkEligibility({
        ...base,
        requested: [
          { orderItemId: "i1", quantity: 1 },
          { orderItemId: "i1", quantity: 2 },
        ],
      }),
    ).toEqual({ ok: false, reason: "QUANTITY_EXCEEDED" });
    expect(checkEligibility({ ...base, requested: [{ orderItemId: "i1", quantity: 2 }] })).toEqual({
      ok: true,
    });
  });

  it("NOT_EXCHANGEABLE for hygiene categories", () => {
    expect(
      checkEligibility({
        ...base,
        requested: [
          { orderItemId: "i1", quantity: 1 },
          { orderItemId: "i3", quantity: 1 },
        ],
      }),
    ).toEqual({ ok: false, reason: "NOT_EXCHANGEABLE" });
  });

  it.each(EXCHANGE_REASONS)("hygiene item with reason %s", (reason) => {
    const allowed = reason === "DAMAGED" || reason === "WRONG_ITEM";
    expect(isReasonAllowed(false, reason)).toBe(allowed);
    expect(isReasonAllowed(true, reason)).toBe(true);
    expect(
      checkEligibility({ ...base, reason, requested: [{ orderItemId: "i3", quantity: 1 }] }),
    ).toEqual(allowed ? { ok: true } : { ok: false, reason: "NOT_EXCHANGEABLE" });
  });

  it("a fault does not lift the window or the quantity limit for hygiene items", () => {
    const damaged = { ...base, reason: "DAMAGED" as const };
    expect(
      checkEligibility({ ...damaged, requested: [{ orderItemId: "i3", quantity: 2 }] }),
    ).toEqual({ ok: false, reason: "QUANTITY_EXCEEDED" });
    expect(
      checkEligibility({
        ...damaged,
        now: new Date("2026-12-15T10:00:00Z"),
        requested: [{ orderItemId: "i3", quantity: 1 }],
      }),
    ).toEqual({ ok: false, reason: "WINDOW_EXPIRED" });
  });

  it("throws for items that are not part of the order and invalid quantities", () => {
    expect(
      codeOf(() => checkEligibility({ ...base, requested: [{ orderItemId: "x", quantity: 1 }] })),
    ).toBe("UNKNOWN_ORDER_ITEM");
    expect(
      codeOf(() => checkEligibility({ ...base, requested: [{ orderItemId: "i1", quantity: -1 }] })),
    ).toBe("INVALID_AMOUNT");
  });

  it("has a Bosnian message for every reason", () => {
    for (const message of Object.values(ELIGIBILITY_MESSAGES)) {
      expect(message.length).toBeGreaterThan(10);
    }
    expect(Object.keys(ELIGIBILITY_MESSAGES).sort()).toEqual([
      "NOTHING_SELECTED",
      "NOT_DELIVERED",
      "NOT_EXCHANGEABLE",
      "QUANTITY_EXCEEDED",
      "WINDOW_EXPIRED",
    ]);
  });
});

describe("refundAmount", () => {
  const items = [
    { finalUnitPrice: 2790, quantity: 2 },
    { finalUnitPrice: 1600, quantity: 1 },
  ];

  it("sums returned items without shipping by default", () => {
    expect(refundAmount(items)).toBe(7180);
    expect(refundAmount([])).toBe(0);
    expect(refundAmount(items, { includeShipping: false, shippingFee: 1000 })).toBe(7180);
  });

  it("adds shipping when requested", () => {
    expect(refundAmount(items, { includeShipping: true, shippingFee: 1000 })).toBe(8180);
  });

  it("validates amounts", () => {
    expect(codeOf(() => refundAmount([{ finalUnitPrice: 10.5, quantity: 1 }]))).toBe(
      "INVALID_AMOUNT",
    );
    expect(codeOf(() => refundAmount(items, { includeShipping: true, shippingFee: -5 }))).toBe(
      "INVALID_AMOUNT",
    );
  });
});
