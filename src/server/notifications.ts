import "server-only";

import type { ExchangeStatus, OrderStatus } from "@/domain";

/**
 * Domain events that trigger customer/admin e-mails. Phase 5 implements
 * these (templates, EmailLog). Until then they are no-ops.
 *
 * Rules for callers:
 * - Call AFTER the database transaction has committed (never inside it).
 * - Never let a failure here undo or fail the user's action: wrap in
 *   try/catch and log without personal data.
 */

/** Admin changed an order's status (CONFIRMED, SHIPPED, DELIVERED, CANCELLED, REFUSED, returns). */
export async function onOrderStatusChanged(event: {
  orderId: string;
  from: OrderStatus;
  to: OrderStatus;
  note?: string | null;
}): Promise<void> {
  void event;
}

/** Customer submitted an exchange/return request (customer receipt + admin alert). */
export async function onExchangeRequested(event: { requestId: string }): Promise<void> {
  void event;
}

/** Admin moved an exchange/return request (APPROVED/REJECTED with message, ITEM_RECEIVED, NEW_SHIPMENT_SENT, REFUNDED, COMPLETED). */
export async function onExchangeStatusChanged(event: {
  requestId: string;
  from: ExchangeStatus;
  to: ExchangeStatus;
}): Promise<void> {
  void event;
}

/** Run a notification without ever failing the caller. */
export async function notifySafely(run: () => Promise<void>): Promise<void> {
  try {
    await run();
  } catch (error) {
    console.error("notification failed:", error instanceof Error ? error.name : typeof error);
  }
}
