/**
 * Rules for orders handled in the admin panel: which status changes staff can
 * pick by hand, cash on delivery, and returns recorded per item.
 */
import { DomainError } from "./errors";
import { refundAmount } from "./exchange";
import { assertQuantity } from "./money";
import { assertTransition, nextStatuses, returnStatusAfter } from "./order-status";
import type { ExchangeStatus, ExchangeType, OrderStatus, ReturnCondition } from "./types";

/** Statuses that only follow from recorded returns, never from a button. */
const RETURN_STATUSES: readonly OrderStatus[] = ["PARTIALLY_RETURNED", "RETURNED"];

/** Next statuses staff may choose directly. */
export function manualNextStatuses(from: OrderStatus): OrderStatus[] {
  return nextStatuses(from).filter((to) => !RETURN_STATUSES.includes(to));
}

/** The customer received the goods (some may have come back since). */
export const DELIVERED_STATUSES = [
  "DELIVERED",
  "PARTIALLY_RETURNED",
  "RETURNED",
] as const satisfies readonly OrderStatus[];

/** The courier has or had the parcel: its cash is owed to the shop until marked collected. */
export const COD_DUE_STATUSES = [
  "SHIPPED",
  ...DELIVERED_STATUSES,
] as const satisfies readonly OrderStatus[];

/** Cash can be marked as collected only once the order was delivered. */
export function canMarkCodCollected(status: OrderStatus): boolean {
  return (DELIVERED_STATUSES as readonly OrderStatus[]).includes(status);
}

/** Returns can be recorded for delivered orders that still have something to return. */
export function canRecordReturn(status: OrderStatus): boolean {
  return status === "DELIVERED" || status === "PARTIALLY_RETURNED";
}

export interface ReturnableItem {
  id: string;
  quantity: number;
  returnedQuantity: number;
  /** Units already returned or part of a request, see `coveredUnits`. */
  coveredQuantity: number;
  finalUnitPrice: number;
}

/**
 * Units of an order line that cannot be returned (again). The same rule as the
 * customer portal's `coveredQuantity` (exchange-request.ts): rejected requests
 * free their units; exchanged units stay covered by the request because an
 * exchange never changes `returnedQuantity`; a RETURN raises it on receipt, so
 * received returns and `returnedQuantity` overlap and only the larger counts.
 */
export function coveredUnits(
  requests: readonly { type: ExchangeType; status: ExchangeStatus; quantity: number }[],
  returnedQuantity: number,
): number {
  let open = 0;
  let receivedReturns = 0;
  for (const { type, status, quantity } of requests) {
    if (status === "REJECTED") continue;
    const waiting = status === "PENDING" || status === "APPROVED";
    if (type === "RETURN" && !waiting) receivedReturns += quantity;
    else open += quantity;
  }
  return open + Math.max(receivedReturns, returnedQuantity);
}

/** Units a new return can still take. */
export function returnableQuantity(
  item: Pick<ReturnableItem, "quantity" | "coveredQuantity">,
): number {
  return Math.max(0, item.quantity - item.coveredQuantity);
}

type PricedQuantity = { finalUnitPrice: number; quantity: number };

/**
 * Whether shipping was refunded by an earlier refund of the order: a refund
 * can exceed the value of its items only by the shipping fee.
 */
export function isShippingRefunded(
  refunds: readonly { refundAmount: number | null; items: readonly PricedQuantity[] }[],
): boolean {
  return refunds.some((r) => r.refundAmount !== null && r.refundAmount > refundAmount(r.items));
}

/** Refund for returned items; throws `SHIPPING_ALREADY_REFUNDED` on a second shipping refund. */
export function refundFor({
  items,
  includeShipping,
  shippingFee,
  shippingAlreadyRefunded,
}: {
  items: readonly PricedQuantity[];
  includeShipping: boolean;
  shippingFee: number;
  shippingAlreadyRefunded: boolean;
}): number {
  if (includeShipping && shippingAlreadyRefunded) {
    throw new DomainError("SHIPPING_ALREADY_REFUNDED", "shipping was refunded before");
  }
  return refundAmount(items, { includeShipping, shippingFee });
}

/** Order status once `returned` more units (by item id) came back. Throws on a forbidden change. */
export function orderStatusAfterReturn(
  orderStatus: OrderStatus,
  items: readonly { id: string; quantity: number; returnedQuantity: number }[],
  returned: ReadonlyMap<string, number>,
): "PARTIALLY_RETURNED" | "RETURNED" {
  const next = returnStatusAfter(
    items.map((item) => ({
      quantity: item.quantity,
      returnedQuantity: item.returnedQuantity + (returned.get(item.id) ?? 0),
    })),
  );
  if (next === "DELIVERED") throw new DomainError("NOTHING_SELECTED", "nothing was returned");
  assertTransition(orderStatus, next);
  return next;
}

export interface ReturnLine {
  orderItemId: string;
  quantity: number;
  condition: ReturnCondition;
}

/**
 * Validates a return recorded on an order and computes its outcome.
 * DomainError codes: INVALID_TRANSITION, NOTHING_SELECTED, UNKNOWN_ORDER_ITEM,
 * DUPLICATE_ITEM, QUANTITY_EXCEEDED, SHIPPING_ALREADY_REFUNDED.
 */
export function planReturn({
  orderStatus,
  items,
  lines,
  includeShipping,
  shippingFee,
  shippingAlreadyRefunded,
}: {
  orderStatus: OrderStatus;
  items: readonly ReturnableItem[];
  lines: readonly ReturnLine[];
  includeShipping: boolean;
  shippingFee: number;
  shippingAlreadyRefunded: boolean;
}): { refundAmount: number; orderStatus: "PARTIALLY_RETURNED" | "RETURNED" } {
  if (!canRecordReturn(orderStatus)) {
    throw new DomainError("INVALID_TRANSITION", `no returns for a ${orderStatus} order`);
  }
  if (lines.length === 0) throw new DomainError("NOTHING_SELECTED", "nothing was returned");

  const byId = new Map(items.map((item) => [item.id, item]));
  const returned = new Map<string, number>();
  const refunded: PricedQuantity[] = [];
  for (const line of lines) {
    assertQuantity(line.quantity, "returned quantity");
    const item = byId.get(line.orderItemId);
    if (!item) throw new DomainError("UNKNOWN_ORDER_ITEM", "item is not in the order");
    if (returned.has(item.id)) throw new DomainError("DUPLICATE_ITEM", "item listed twice");
    if (line.quantity > returnableQuantity(item)) {
      throw new DomainError("QUANTITY_EXCEEDED", "more units than can still be returned");
    }
    returned.set(item.id, line.quantity);
    refunded.push({ finalUnitPrice: item.finalUnitPrice, quantity: line.quantity });
  }

  return {
    refundAmount: refundFor({
      items: refunded,
      includeShipping,
      shippingFee,
      shippingAlreadyRefunded,
    }),
    orderStatus: orderStatusAfterReturn(orderStatus, items, returned),
  };
}
