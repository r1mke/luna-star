import "server-only";

/**
 * Hook called once after an order has been committed. Phase 5 (e-mail
 * notifications) implements it: customer confirmation + admin notification,
 * with EmailLog rows. It must never throw into the checkout flow; the caller
 * already guards it, but keep implementations failure-tolerant too.
 *
 * Intentionally a no-op until phase 5.
 */
export async function onOrderPlaced(orderId: string): Promise<void> {
  void orderId;
}
