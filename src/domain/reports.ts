/** Report arithmetic (pure). Amounts in feninga; periods are `YYYY-MM-DD` or `YYYY-MM`. */

export interface DeliveredRow {
  period: string;
  orders: number;
  /** Goods after discounts. */
  goods: number;
  shipping: number;
}

export interface RevenueRow extends DeliveredRow {
  refunds: number;
  /** goods + shipping − refunds */
  net: number;
}

export interface RevenueReport {
  rows: RevenueRow[];
  total: Omit<RevenueRow, "period">;
}

/**
 * Revenue counts an order in the period it was DELIVERED (cash on delivery is
 * earned then) and a refund in the period the money was given back, so a
 * finished period never changes later. A period with only refunds is negative.
 */
export function revenueReport(
  delivered: readonly DeliveredRow[],
  refunds: readonly { period: string; amount: number }[],
): RevenueReport {
  const byPeriod = new Map<string, RevenueRow>();
  const row = (period: string): RevenueRow => {
    const existing = byPeriod.get(period);
    if (existing) return existing;
    const created = { period, orders: 0, goods: 0, shipping: 0, refunds: 0, net: 0 };
    byPeriod.set(period, created);
    return created;
  };
  for (const d of delivered) {
    const target = row(d.period);
    target.orders += d.orders;
    target.goods += d.goods;
    target.shipping += d.shipping;
  }
  for (const r of refunds) row(r.period).refunds += r.amount;

  const total = { orders: 0, goods: 0, shipping: 0, refunds: 0, net: 0 };
  const rows = [...byPeriod.values()].sort((a, b) => (a.period < b.period ? -1 : 1));
  for (const r of rows) {
    r.net = r.goods + r.shipping - r.refunds;
    total.orders += r.orders;
    total.goods += r.goods;
    total.shipping += r.shipping;
    total.refunds += r.refunds;
    total.net += r.net;
  }
  return { rows, total };
}
