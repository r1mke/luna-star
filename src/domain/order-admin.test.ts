import { describe, expect, it } from "vitest";

import {
  canMarkCodCollected,
  canRecordReturn,
  coveredUnits,
  isShippingRefunded,
  manualNextStatuses,
  orderStatusAfterReturn,
  planReturn,
  refundFor,
  returnableQuantity,
  type ReturnableItem,
} from "./order-admin";
import { ORDER_STATUSES, type ExchangeStatus } from "./types";

const item = (over: Partial<ReturnableItem> = {}): ReturnableItem => ({
  id: "a",
  quantity: 3,
  returnedQuantity: 0,
  coveredQuantity: 0,
  finalUnitPrice: 2790,
  ...over,
});

const plan = (over: Partial<Parameters<typeof planReturn>[0]> = {}) =>
  planReturn({
    orderStatus: "DELIVERED",
    items: [item(), item({ id: "b", quantity: 1, finalUnitPrice: 5000 })],
    lines: [{ orderItemId: "a", quantity: 1, condition: "RESTOCK" }],
    includeShipping: false,
    shippingFee: 1000,
    shippingAlreadyRefunded: false,
    ...over,
  });

const code = (value: string) => expect.objectContaining({ code: value });

describe("manualNextStatuses", () => {
  it("offers domain transitions except those that follow from returns", () => {
    expect(manualNextStatuses("NEW")).toEqual(["CONFIRMED", "CANCELLED"]);
    expect(manualNextStatuses("SHIPPED")).toEqual(["DELIVERED", "REFUSED"]);
    expect(manualNextStatuses("DELIVERED")).toEqual([]);
    expect(manualNextStatuses("PARTIALLY_RETURNED")).toEqual([]);
  });
});

describe("cash on delivery and returns by status", () => {
  it("collects only after delivery", () => {
    expect(ORDER_STATUSES.filter(canMarkCodCollected)).toEqual([
      "DELIVERED",
      "PARTIALLY_RETURNED",
      "RETURNED",
    ]);
  });

  it("records returns only while something can come back", () => {
    expect(ORDER_STATUSES.filter(canRecordReturn)).toEqual(["DELIVERED", "PARTIALLY_RETURNED"]);
  });
});

describe("returnableQuantity", () => {
  it("is what is not covered, never negative", () => {
    expect(returnableQuantity(item())).toBe(3);
    expect(returnableQuantity(item({ coveredQuantity: 2 }))).toBe(1);
    expect(returnableQuantity(item({ coveredQuantity: 5 }))).toBe(0);
  });
});

describe("coveredUnits (same rule as the customer portal)", () => {
  const one = (type: "EXCHANGE" | "RETURN", status: ExchangeStatus) => ({
    type,
    status,
    quantity: 1,
  });

  it("counts open requests and exchanges of any stage on top of returned units", () => {
    expect(coveredUnits([], 2)).toBe(2);
    expect(coveredUnits([one("RETURN", "PENDING")], 1)).toBe(2);
    expect(coveredUnits([one("RETURN", "APPROVED")], 1)).toBe(2);
    expect(coveredUnits([one("EXCHANGE", "COMPLETED")], 1)).toBe(2);
  });

  it("does not count received returns twice and frees rejected units", () => {
    expect(coveredUnits([one("RETURN", "ITEM_RECEIVED")], 1)).toBe(1);
    expect(coveredUnits([one("RETURN", "COMPLETED"), one("RETURN", "PENDING")], 1)).toBe(2);
    expect(coveredUnits([one("EXCHANGE", "REJECTED")], 0)).toBe(0);
  });
});

describe("shipping refund", () => {
  const items = [{ finalUnitPrice: 2000, quantity: 2 }];

  it("detects an earlier shipping refund", () => {
    expect(isShippingRefunded([])).toBe(false);
    expect(isShippingRefunded([{ refundAmount: null, items }])).toBe(false);
    expect(isShippingRefunded([{ refundAmount: 4000, items }])).toBe(false);
    expect(isShippingRefunded([{ refundAmount: 5000, items }])).toBe(true);
  });

  it("is refunded at most once", () => {
    const refund = (includeShipping: boolean, shippingAlreadyRefunded: boolean) =>
      refundFor({ items, shippingFee: 1000, includeShipping, shippingAlreadyRefunded });
    expect(refund(true, false)).toBe(5000);
    expect(refund(false, true)).toBe(4000);
    expect(() => refund(true, true)).toThrow(code("SHIPPING_ALREADY_REFUNDED"));
  });
});

describe("orderStatusAfterReturn", () => {
  it("goes to RETURNED when the last unit comes back", () => {
    const items = [{ id: "a", quantity: 2, returnedQuantity: 1 }];
    expect(orderStatusAfterReturn("PARTIALLY_RETURNED", items, new Map([["a", 1]]))).toBe(
      "RETURNED",
    );
  });

  it("refuses orders that were not delivered and empty returns", () => {
    const items = [{ id: "a", quantity: 2, returnedQuantity: 0 }];
    expect(() => orderStatusAfterReturn("SHIPPED", items, new Map([["a", 1]]))).toThrow(
      code("INVALID_TRANSITION"),
    );
    expect(() => orderStatusAfterReturn("DELIVERED", items, new Map())).toThrow(
      code("NOTHING_SELECTED"),
    );
  });
});

describe("planReturn", () => {
  it("computes the refund from final prices and the partial status", () => {
    expect(plan()).toEqual({ refundAmount: 2790, orderStatus: "PARTIALLY_RETURNED" });
  });

  it("returns everything with shipping", () => {
    expect(
      plan({
        lines: [
          { orderItemId: "a", quantity: 3, condition: "RESTOCK" },
          { orderItemId: "b", quantity: 1, condition: "WRITE_OFF" },
        ],
        includeShipping: true,
      }),
    ).toEqual({ refundAmount: 3 * 2790 + 5000 + 1000, orderStatus: "RETURNED" });
  });

  const line = (orderItemId: string, quantity: number) => ({
    orderItemId,
    quantity,
    condition: "RESTOCK" as const,
  });
  it("rejects invalid returns", () => {
    expect(() => plan({ orderStatus: "SHIPPED" })).toThrow(code("INVALID_TRANSITION"));
    expect(() => plan({ lines: [] })).toThrow(code("NOTHING_SELECTED"));
    expect(() => plan({ lines: [line("x", 1)] })).toThrow(code("UNKNOWN_ORDER_ITEM"));
    expect(() => plan({ lines: [line("b", 2)] })).toThrow(code("QUANTITY_EXCEEDED"));
    expect(() => plan({ lines: [line("a", 1), line("a", 1)] })).toThrow(code("DUPLICATE_ITEM"));
    expect(() => plan({ lines: [line("a", 0)] })).toThrow(code("INVALID_QUANTITY"));
  });
});
