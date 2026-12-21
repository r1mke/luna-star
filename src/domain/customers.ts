/** Customer rules for the admin panel: who may be blocked by whom, and statistics. */
import { DELIVERED_STATUSES } from "./order-admin";
import type { OrderStatus } from "./types";

type Role = "CUSTOMER" | "STAFF" | "OWNER";

export type ModerationDenial = "SELF" | "ADMIN_ACCOUNT";

/**
 * Flagging and blocking: nobody can moderate their own account, and staff can
 * moderate customers only. Owners can also block staff and other owners (the
 * acting owner always remains). Returns null when allowed.
 */
export function moderationDenial(
  actor: { id: string; role: Role },
  target: { id: string; role: Role },
): ModerationDenial | null {
  if (actor.id === target.id) return "SELF";
  if (actor.role === "OWNER") return null;
  if (actor.role === "STAFF" && target.role === "CUSTOMER") return null;
  return "ADMIN_ACCOUNT";
}

export interface CustomerStats {
  orderCount: number;
  /** Delivered orders (goods + shipping) minus refunds, in feninga. */
  spent: number;
  refusedCount: number;
  cancelledCount: number;
}

export function customerStats(
  orders: readonly { status: OrderStatus; total: number; refunded: number }[],
): CustomerStats {
  const stats: CustomerStats = { orderCount: 0, spent: 0, refusedCount: 0, cancelledCount: 0 };
  for (const order of orders) {
    stats.orderCount += 1;
    if (order.status === "REFUSED") stats.refusedCount += 1;
    if (order.status === "CANCELLED") stats.cancelledCount += 1;
    if ((DELIVERED_STATUSES as readonly OrderStatus[]).includes(order.status)) {
      stats.spent += order.total - order.refunded;
    }
  }
  return stats;
}
