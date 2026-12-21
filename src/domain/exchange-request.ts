/**
 * Customer side of exchange/return requests (docs/01-analiza.md §9): how many
 * units of an order line can still be requested, whether a request can be
 * started at all, and which replacement variants are valid. Pure; built on
 * `checkEligibility` so the portal and the service share one set of rules.
 */
import {
  checkEligibility,
  exchangeDeadline,
  isVoidExchange,
  type EligibilityFailure,
  type EligibilityItem,
} from "./exchange";
import type { ExchangeStatus, ExchangeType, OrderStatus } from "./types";

/** Requests whose returned piece is not in the shop yet. */
const NOT_RECEIVED: readonly ExchangeStatus[] = ["PENDING", "APPROVED"];

/**
 * Units of an order line that can no longer be requested. Rejected and expired requests
 * free their units. `returnedQuantity` (returns recorded by the admin) also
 * grows when a RETURN request is received, so received returns and
 * `returnedQuantity` overlap and only the larger one counts.
 */
export function coveredQuantity(
  requests: readonly { type: ExchangeType; status: ExchangeStatus; quantity: number }[],
  returnedQuantity: number,
): number {
  let open = 0;
  let receivedReturns = 0;
  for (const { type, status, quantity } of requests) {
    if (isVoidExchange(status)) continue;
    if (type === "RETURN" && !NOT_RECEIVED.includes(status)) receivedReturns += quantity;
    else open += quantity;
  }
  return open + Math.max(receivedReturns, returnedQuantity);
}

export type RequestAvailability =
  { ok: true; deadline: Date } | { ok: false; reason: EligibilityFailure; deadline: Date | null };

/**
 * Whether at least one unit of the order can be requested right now. The
 * reason is chosen later, so this assumes one that every category allows.
 */
export function requestAvailability({
  orderStatus,
  deliveredAt,
  now,
  windowDays,
  items,
}: {
  orderStatus: OrderStatus;
  deliveredAt: Date | null;
  now: Date;
  windowDays: number;
  items: readonly EligibilityItem[];
}): RequestAvailability {
  const deadline = deliveredAt ? exchangeDeadline(deliveredAt, windowDays) : null;
  let reason: EligibilityFailure = "NOTHING_SELECTED";
  for (const item of items) {
    const result = checkEligibility({
      orderStatus,
      deliveredAt,
      now,
      windowDays,
      items,
      requested: [{ orderItemId: item.orderItemId, quantity: 1 }],
      reason: "DAMAGED",
    });
    if (result.ok) return { ok: true, deadline: deadline! };
    reason = result.reason;
  }
  return { ok: false, reason, deadline };
}

export type ReplacementFailure = "WRONG_PRODUCT" | "SAME_VARIANT" | "OUT_OF_STOCK";

/**
 * Replacement rules for EXCHANGE: another variant of the same product with
 * enough stock. Lines asking for the same replacement are summed. Stock is
 * only checked here; the admin's approval reserves it.
 */
export function checkReplacements(
  lines: readonly {
    productId: string;
    variantId: string;
    quantity: number;
    replacement: { id: string; productId: string; stock: number } | null;
  }[],
): { ok: true } | { ok: false; reason: ReplacementFailure } {
  const wanted = new Map<string, number>();
  for (const { productId, variantId, quantity, replacement } of lines) {
    if (replacement === null || replacement.productId !== productId) {
      return { ok: false, reason: "WRONG_PRODUCT" };
    }
    if (replacement.id === variantId) return { ok: false, reason: "SAME_VARIANT" };
    const total = (wanted.get(replacement.id) ?? 0) + quantity;
    if (total > replacement.stock) return { ok: false, reason: "OUT_OF_STOCK" };
    wanted.set(replacement.id, total);
  }
  return { ok: true };
}
