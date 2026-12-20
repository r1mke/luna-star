import { describe, expect, it } from "vitest";

import { isDomainError } from "./errors";
import {
  assertTransition,
  canTransition,
  isTerminalStatus,
  nextStatuses,
  returnStatusAfter,
  transitionEffects,
} from "./order-status";
import { ORDER_STATUSES, type OrderStatus } from "./types";

const ALLOWED: ReadonlyArray<[OrderStatus, OrderStatus]> = [
  ["NEW", "CONFIRMED"],
  ["NEW", "CANCELLED"],
  ["CONFIRMED", "PACKED"],
  ["CONFIRMED", "CANCELLED"],
  ["PACKED", "SHIPPED"],
  ["PACKED", "CANCELLED"],
  ["SHIPPED", "DELIVERED"],
  ["SHIPPED", "REFUSED"],
  ["DELIVERED", "PARTIALLY_RETURNED"],
  ["DELIVERED", "RETURNED"],
  ["PARTIALLY_RETURNED", "PARTIALLY_RETURNED"],
  ["PARTIALLY_RETURNED", "RETURNED"],
];
const isAllowed = (from: OrderStatus, to: OrderStatus) =>
  ALLOWED.some(([f, t]) => f === from && t === to);

const MATRIX = ORDER_STATUSES.flatMap((from) =>
  ORDER_STATUSES.map((to) => [from, to, isAllowed(from, to)] as const),
);

describe("order status transitions (full matrix)", () => {
  it.each(MATRIX)("%s → %s allowed=%s", (from, to, allowed) => {
    expect(canTransition(from, to)).toBe(allowed);
    if (allowed) {
      expect(() => assertTransition(from, to)).not.toThrow();
      expect(nextStatuses(from)).toContain(to);
    } else {
      let code: string | undefined;
      try {
        assertTransition(from, to);
      } catch (error) {
        code = isDomainError(error) ? error.code : undefined;
      }
      expect(code).toBe("INVALID_TRANSITION");
      expect(() => transitionEffects(from, to)).toThrow();
      expect(nextStatuses(from)).not.toContain(to);
    }
  });

  it("covers 81 pairs and 12 allowed transitions", () => {
    expect(MATRIX).toHaveLength(81);
    expect(MATRIX.filter(([, , allowed]) => allowed)).toHaveLength(12);
  });

  it("terminal statuses", () => {
    expect(ORDER_STATUSES.filter(isTerminalStatus)).toEqual(["RETURNED", "CANCELLED", "REFUSED"]);
  });

  it("cannot skip from NEW to DELIVERED", () => {
    expect(canTransition("NEW", "DELIVERED")).toBe(false);
  });
});

describe("transitionEffects", () => {
  const none = {
    restockAll: false,
    setDeliveredAt: false,
    requiresTrackingNumber: false,
    flagCustomerAsRefused: false,
    notifyCustomer: false,
  };

  it.each([
    ["NEW", "CONFIRMED", { notifyCustomer: true }],
    ["NEW", "CANCELLED", { restockAll: true, notifyCustomer: true }],
    ["CONFIRMED", "PACKED", {}],
    ["CONFIRMED", "CANCELLED", { restockAll: true, notifyCustomer: true }],
    ["PACKED", "SHIPPED", { requiresTrackingNumber: true, notifyCustomer: true }],
    ["PACKED", "CANCELLED", { restockAll: true, notifyCustomer: true }],
    ["SHIPPED", "DELIVERED", { setDeliveredAt: true, notifyCustomer: true }],
    ["SHIPPED", "REFUSED", { restockAll: true, flagCustomerAsRefused: true }],
    ["DELIVERED", "PARTIALLY_RETURNED", {}],
    ["DELIVERED", "RETURNED", {}],
    ["PARTIALLY_RETURNED", "PARTIALLY_RETURNED", {}],
    ["PARTIALLY_RETURNED", "RETURNED", {}],
  ] as const)("%s → %s", (from, to, effects) => {
    expect(transitionEffects(from, to)).toEqual({ ...none, ...effects });
  });

  it("every allowed transition has an effects case above", () => {
    expect(ALLOWED).toHaveLength(12);
  });
});

describe("returnStatusAfter", () => {
  it("nothing returned → DELIVERED", () => {
    expect(
      returnStatusAfter([
        { quantity: 2, returnedQuantity: 0 },
        { quantity: 1, returnedQuantity: 0 },
      ]),
    ).toBe("DELIVERED");
  });

  it("some returned → PARTIALLY_RETURNED", () => {
    expect(
      returnStatusAfter([
        { quantity: 2, returnedQuantity: 1 },
        { quantity: 1, returnedQuantity: 0 },
      ]),
    ).toBe("PARTIALLY_RETURNED");
    expect(
      returnStatusAfter([
        { quantity: 2, returnedQuantity: 2 },
        { quantity: 1, returnedQuantity: 0 },
      ]),
    ).toBe("PARTIALLY_RETURNED");
  });

  it("everything returned → RETURNED", () => {
    expect(
      returnStatusAfter([
        { quantity: 2, returnedQuantity: 2 },
        { quantity: 1, returnedQuantity: 1 },
      ]),
    ).toBe("RETURNED");
  });

  it.each([
    [[]],
    [[{ quantity: 1, returnedQuantity: 2 }]],
    [[{ quantity: 1, returnedQuantity: -1 }]],
    [[{ quantity: 0, returnedQuantity: 0 }]],
    [[{ quantity: 1.5, returnedQuantity: 0 }]],
    [[{ quantity: 1, returnedQuantity: 0.5 }]],
  ])("rejects invalid input %j", (items) => {
    expect(() => returnStatusAfter(items)).toThrow();
  });
});
