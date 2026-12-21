import { describe, expect, it } from "vitest";

import { checkReplacements, coveredQuantity, requestAvailability } from "./exchange-request";
import { MS_PER_DAY } from "./time";
import type { ExchangeStatus } from "./types";

describe("coveredQuantity", () => {
  it("ignores rejected and expired requests and sums the others", () => {
    expect(
      coveredQuantity(
        [
          { type: "EXCHANGE", status: "REJECTED", quantity: 3 },
          { type: "EXCHANGE", status: "EXPIRED", quantity: 2 },
          { type: "EXCHANGE", status: "PENDING", quantity: 1 },
          { type: "EXCHANGE", status: "COMPLETED", quantity: 1 },
          { type: "RETURN", status: "APPROVED", quantity: 2 },
        ],
        0,
      ),
    ).toBe(4);
  });

  it("does not count a received return twice when it is also recorded as returned", () => {
    expect(coveredQuantity([{ type: "RETURN", status: "REFUNDED", quantity: 1 }], 1)).toBe(1);
    // Received but not recorded on the order line yet.
    expect(coveredQuantity([{ type: "RETURN", status: "ITEM_RECEIVED", quantity: 1 }], 0)).toBe(1);
  });

  it("adds returns recorded by the admin to open requests", () => {
    expect(coveredQuantity([{ type: "RETURN", status: "PENDING", quantity: 1 }], 1)).toBe(2);
    expect(coveredQuantity([], 2)).toBe(2);
  });
});

describe("coveredQuantity in admin returns", () => {
  const one = (type: "EXCHANGE" | "RETURN", status: ExchangeStatus) => ({
    type,
    status,
    quantity: 1,
  });

  it("counts open requests and exchanges of any stage on top of returned units", () => {
    expect(coveredQuantity([], 2)).toBe(2);
    expect(coveredQuantity([one("RETURN", "PENDING")], 1)).toBe(2);
    expect(coveredQuantity([one("RETURN", "APPROVED")], 1)).toBe(2);
    expect(coveredQuantity([one("EXCHANGE", "COMPLETED")], 1)).toBe(2);
  });

  it("does not count received returns twice and frees rejected units", () => {
    expect(coveredQuantity([one("RETURN", "ITEM_RECEIVED")], 1)).toBe(1);
    expect(coveredQuantity([one("RETURN", "COMPLETED"), one("RETURN", "PENDING")], 1)).toBe(2);
    expect(coveredQuantity([one("EXCHANGE", "REJECTED")], 0)).toBe(0);
  });
});

describe("requestAvailability", () => {
  const deliveredAt = new Date("2026-12-01T10:00:00Z");
  const item = (over = {}) => ({
    orderItemId: "a",
    quantity: 1,
    alreadyRequestedQuantity: 0,
    categoryExchangeable: true,
    ...over,
  });
  const base = {
    orderStatus: "DELIVERED" as const,
    deliveredAt,
    now: new Date(deliveredAt.getTime() + MS_PER_DAY),
    windowDays: 14,
    items: [item()],
  };

  it("is available with a deadline inside the window", () => {
    expect(requestAvailability(base)).toEqual({
      ok: true,
      deadline: new Date("2026-12-15T10:00:00Z"),
    });
  });

  it("one requestable item is enough", () => {
    const items = [
      item({ orderItemId: "y", alreadyRequestedQuantity: 1 }),
      item({ orderItemId: "z" }),
    ];
    expect(requestAvailability({ ...base, items }).ok).toBe(true);
  });

  it("a hygiene item is requestable (damaged or wrongly sent)", () => {
    const items = [item({ categoryExchangeable: false })];
    expect(requestAvailability({ ...base, items }).ok).toBe(true);
  });

  it.each([
    ["NOT_DELIVERED", { orderStatus: "SHIPPED" as const, deliveredAt: null }],
    ["WINDOW_EXPIRED", { now: new Date(deliveredAt.getTime() + 14 * MS_PER_DAY) }],
    ["QUANTITY_EXCEEDED", { items: [item({ alreadyRequestedQuantity: 1 })] }],
    [
      "QUANTITY_EXCEEDED",
      {
        items: [
          item({ alreadyRequestedQuantity: 1 }),
          item({
            orderItemId: "b",
            categoryExchangeable: false,
            alreadyRequestedQuantity: 1,
          }),
        ],
      },
    ],
    ["NOTHING_SELECTED", { items: [] }],
  ])("reports %s", (reason, over) => {
    expect(requestAvailability({ ...base, ...over })).toMatchObject({ ok: false, reason });
  });
});

describe("checkReplacements", () => {
  const line = (over = {}) => ({
    productId: "p",
    variantId: "v1",
    quantity: 1,
    replacement: { id: "v2", productId: "p", stock: 1 },
    ...over,
  });

  it("accepts another variant of the same product in stock", () => {
    expect(checkReplacements([line()])).toEqual({ ok: true });
  });

  it.each([
    ["WRONG_PRODUCT", [line({ replacement: null })]],
    ["WRONG_PRODUCT", [line({ replacement: { id: "v2", productId: "other", stock: 9 } })]],
    ["SAME_VARIANT", [line({ replacement: { id: "v1", productId: "p", stock: 9 } })]],
    ["OUT_OF_STOCK", [line({ quantity: 2 })]],
    ["OUT_OF_STOCK", [line(), line()]],
  ])("rejects %s", (reason, lines) => {
    expect(checkReplacements(lines)).toEqual({ ok: false, reason });
  });
});
