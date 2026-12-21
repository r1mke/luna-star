import { describe, expect, it } from "vitest";

import { revenueReport } from "./reports";

describe("revenueReport", () => {
  it("merges deliveries and refunds by period and totals them", () => {
    const report = revenueReport(
      [
        { period: "2026-12-02", orders: 2, goods: 9000, shipping: 1000 },
        { period: "2026-12-01", orders: 1, goods: 5000, shipping: 0 },
      ],
      [
        { period: "2026-12-02", amount: 3000 },
        { period: "2026-12-03", amount: 500 },
      ],
    );
    expect(report.rows).toEqual([
      { period: "2026-12-01", orders: 1, goods: 5000, shipping: 0, refunds: 0, net: 5000 },
      { period: "2026-12-02", orders: 2, goods: 9000, shipping: 1000, refunds: 3000, net: 7000 },
      { period: "2026-12-03", orders: 0, goods: 0, shipping: 0, refunds: 500, net: -500 },
    ]);
    expect(report.total).toEqual({
      orders: 3,
      goods: 14_000,
      shipping: 1000,
      refunds: 3500,
      net: 11_500,
    });
  });

  it("is empty without data", () => {
    expect(revenueReport([], [])).toEqual({
      rows: [],
      total: { orders: 0, goods: 0, shipping: 0, refunds: 0, net: 0 },
    });
  });
});
