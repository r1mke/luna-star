/** Order status state machine (docs/01-analiza.md §11.3). */
import { DomainError } from "./errors";
import type { OrderStatus } from "./types";

const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  NEW: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PACKED", "CANCELLED"],
  PACKED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "REFUSED"],
  DELIVERED: ["PARTIALLY_RETURNED", "RETURNED"],
  PARTIALLY_RETURNED: ["PARTIALLY_RETURNED", "RETURNED"],
  RETURNED: [],
  CANCELLED: [],
  REFUSED: [],
};

export function nextStatuses(from: OrderStatus): readonly OrderStatus[] {
  return TRANSITIONS[from];
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function isTerminalStatus(status: OrderStatus): boolean {
  return TRANSITIONS[status].length === 0;
}

/** Throws DomainError `INVALID_TRANSITION` for a forbidden transition. */
export function assertTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransition(from, to)) {
    throw new DomainError("INVALID_TRANSITION", `order status ${from} → ${to} is not allowed`);
  }
}

export interface TransitionEffects {
  /** Put every ordered unit back in stock (cancelled / refused at delivery). */
  restockAll: boolean;
  setDeliveredAt: boolean;
  requiresTrackingNumber: boolean;
  /** Mark the customer as having refused a shipment. */
  flagCustomerAsRefused: boolean;
  /** Send the customer an e-mail (§11.5: confirmed, shipped, delivered, cancelled). */
  notifyCustomer: boolean;
}

const NOTIFY_ON: readonly OrderStatus[] = ["CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"];

/**
 * Side effects the I/O layer must perform for an allowed transition.
 * Return-related restocking is per item (see exchange/returns), not here.
 */
export function transitionEffects(from: OrderStatus, to: OrderStatus): TransitionEffects {
  assertTransition(from, to);
  return {
    restockAll: to === "CANCELLED" || to === "REFUSED",
    setDeliveredAt: to === "DELIVERED",
    requiresTrackingNumber: to === "SHIPPED",
    flagCustomerAsRefused: to === "REFUSED",
    notifyCustomer: NOTIFY_ON.includes(to),
  };
}

/**
 * Status of a delivered order given per-item returned quantities:
 * nothing returned → DELIVERED, everything → RETURNED, otherwise PARTIALLY_RETURNED.
 */
export function returnStatusAfter(
  items: readonly { quantity: number; returnedQuantity: number }[],
): "DELIVERED" | "PARTIALLY_RETURNED" | "RETURNED" {
  if (items.length === 0) {
    throw new DomainError("EMPTY_ORDER", "an order has at least one item");
  }
  let ordered = 0;
  let returned = 0;
  for (const item of items) {
    if (
      !Number.isSafeInteger(item.quantity) ||
      !Number.isSafeInteger(item.returnedQuantity) ||
      item.quantity < 1 ||
      item.returnedQuantity < 0 ||
      item.returnedQuantity > item.quantity
    ) {
      throw new DomainError(
        "INVALID_QUANTITY",
        "returnedQuantity must be an integer between 0 and quantity",
      );
    }
    ordered += item.quantity;
    returned += item.returnedQuantity;
  }
  if (returned === 0) return "DELIVERED";
  if (returned === ordered) return "RETURNED";
  return "PARTIALLY_RETURNED";
}
