/** Exchange / return requests (docs/01-analiza.md §9, §11.3, §11.4). */
import { DomainError } from "./errors";
import { assertAmount, assertQuantity } from "./money";
import { MS_PER_DAY } from "./time";
import type { ExchangeReason, ExchangeStatus, ExchangeType, OrderStatus } from "./types";

// --- State machine ----------------------------------------------------------

const TRANSITIONS: Record<ExchangeStatus, readonly ExchangeStatus[]> = {
  PENDING: ["APPROVED", "REJECTED"],
  APPROVED: ["ITEM_RECEIVED", "EXPIRED"],
  REJECTED: [],
  ITEM_RECEIVED: ["NEW_SHIPMENT_SENT", "REFUNDED"],
  NEW_SHIPMENT_SENT: ["COMPLETED"],
  REFUNDED: ["COMPLETED"],
  COMPLETED: [],
  EXPIRED: [],
};

/** Statuses that only exist for one request type. */
const TYPE_ONLY: Partial<Record<ExchangeStatus, ExchangeType>> = {
  NEW_SHIPMENT_SENT: "EXCHANGE",
  REFUNDED: "RETURN",
  // Only an exchange holds a reserved piece.
  EXPIRED: "EXCHANGE",
};

/** Closed without goods coming back: the units can be requested or returned again. */
export const VOID_EXCHANGE_STATUSES = [
  "REJECTED",
  "EXPIRED",
] as const satisfies readonly ExchangeStatus[];

export const isVoidExchange = (status: ExchangeStatus): boolean =>
  (VOID_EXCHANGE_STATUSES as readonly ExchangeStatus[]).includes(status);

/** How long an approved exchange keeps the replacement reserved. */
export const RESERVATION_DAYS = 14;

/** When the reservation of an exchange approved at `approvedAt` ends. */
export const reservationDeadline = (approvedAt: Date): Date =>
  new Date(approvedAt.getTime() + RESERVATION_DAYS * MS_PER_DAY);

/** Exchanges approved at or before this instant have expired by `now`. */
export const reservationCutoff = (now: Date): Date =>
  new Date(now.getTime() - RESERVATION_DAYS * MS_PER_DAY);

export function canTransitionExchange(
  type: ExchangeType,
  from: ExchangeStatus,
  to: ExchangeStatus,
): boolean {
  if (!TRANSITIONS[from].includes(to)) return false;
  return belongsToType(type, from) && belongsToType(type, to);
}

function belongsToType(type: ExchangeType, status: ExchangeStatus): boolean {
  const only = TYPE_ONLY[status];
  return only === undefined || only === type;
}

export function nextExchangeStatuses(type: ExchangeType, from: ExchangeStatus): ExchangeStatus[] {
  return TRANSITIONS[from].filter((to) => canTransitionExchange(type, from, to));
}

/** Throws DomainError `INVALID_TRANSITION`. */
export function assertExchangeTransition(
  type: ExchangeType,
  from: ExchangeStatus,
  to: ExchangeStatus,
): void {
  if (!canTransitionExchange(type, from, to)) {
    throw new DomainError("INVALID_TRANSITION", `${type} status ${from} → ${to} is not allowed`);
  }
}

// --- Admin decision ---------------------------------------------------------

export type ExchangeDecision = "APPROVE" | "REJECT";

/**
 * The message to the customer is mandatory when rejecting and optional when
 * approving. Returns the trimmed message (null when empty).
 * Throws DomainError `REJECTION_MESSAGE_REQUIRED`.
 */
export function validateDecision({
  decision,
  message,
}: {
  decision: ExchangeDecision;
  message: string | null | undefined;
}): { decision: ExchangeDecision; message: string | null } {
  const trimmed = (message ?? "").trim();
  if (decision === "REJECT" && trimmed === "") {
    throw new DomainError("REJECTION_MESSAGE_REQUIRED", "a rejection needs a message");
  }
  return { decision, message: trimmed === "" ? null : trimmed };
}

// --- Eligibility ------------------------------------------------------------

export const DEFAULT_EXCHANGE_WINDOW_DAYS = 14;

export type EligibilityFailure =
  | "NOT_DELIVERED"
  | "WINDOW_EXPIRED"
  | "NOTHING_SELECTED"
  | "QUANTITY_EXCEEDED"
  | "NOT_EXCHANGEABLE";

export type EligibilityResult = { ok: true } | { ok: false; reason: EligibilityFailure };

export const ELIGIBILITY_MESSAGES: Record<EligibilityFailure, string> = {
  NOT_DELIVERED: "Zamjenu ili povrat možete zatražiti tek kada narudžba bude isporučena.",
  WINDOW_EXPIRED: "Rok za zamjenu ili povrat je istekao.",
  NOTHING_SELECTED: "Odaberite barem jedan artikal i količinu.",
  QUANTITY_EXCEEDED: "Tražena količina je veća od količine koju možete zamijeniti ili vratiti.",
  NOT_EXCHANGEABLE:
    "Donji veš, kupaće kostime i čarape možete prijaviti samo ako su oštećeni ili ako smo poslali pogrešan artikal.",
};

/** The shop's own mistakes. */
const FAULT_REASONS: readonly ExchangeReason[] = ["DAMAGED", "WRONG_ITEM"];

/**
 * Hygiene categories (`exchangeable = false`) can be requested only when the
 * shop made a mistake; every other category for any reason.
 */
export function isReasonAllowed(categoryExchangeable: boolean, reason: ExchangeReason): boolean {
  return categoryExchangeable || FAULT_REASONS.includes(reason);
}

const ELIGIBLE_ORDER_STATUSES: readonly OrderStatus[] = ["DELIVERED", "PARTIALLY_RETURNED"];

/**
 * Exclusive deadline: deliveredAt + windowDays × 24 h. A request at exactly
 * the deadline instant is too late.
 */
export function exchangeDeadline(
  deliveredAt: Date,
  windowDays: number = DEFAULT_EXCHANGE_WINDOW_DAYS,
): Date {
  assertQuantity(windowDays, "windowDays");
  return new Date(deliveredAt.getTime() + windowDays * MS_PER_DAY);
}

export interface EligibilityItem {
  orderItemId: string;
  quantity: number;
  /** Units already covered by earlier (non-rejected) requests. */
  alreadyRequestedQuantity: number;
  categoryExchangeable: boolean;
}

/**
 * Checks, in order: order delivered → within window → something selected →
 * reason allowed for every item → quantities available. Requested lines with the same
 * orderItemId are summed; lines with quantity 0 are ignored.
 * Throws DomainError `UNKNOWN_ORDER_ITEM` if a requested id is not in `items`
 * (the caller must only pass items of the customer's own order).
 */
export function checkEligibility({
  orderStatus,
  deliveredAt,
  now,
  items,
  requested,
  reason,
  windowDays = DEFAULT_EXCHANGE_WINDOW_DAYS,
}: {
  orderStatus: OrderStatus;
  deliveredAt: Date | null;
  now: Date;
  items: readonly EligibilityItem[];
  requested: readonly { orderItemId: string; quantity: number }[];
  reason: ExchangeReason;
  windowDays?: number;
}): EligibilityResult {
  if (!ELIGIBLE_ORDER_STATUSES.includes(orderStatus) || deliveredAt === null) {
    return { ok: false, reason: "NOT_DELIVERED" };
  }
  if (now.getTime() >= exchangeDeadline(deliveredAt, windowDays).getTime()) {
    return { ok: false, reason: "WINDOW_EXPIRED" };
  }

  const totals = new Map<string, number>();
  for (const r of requested) {
    assertAmount(r.quantity, "requested quantity");
    if (r.quantity === 0) continue;
    totals.set(r.orderItemId, (totals.get(r.orderItemId) ?? 0) + r.quantity);
  }
  if (totals.size === 0) return { ok: false, reason: "NOTHING_SELECTED" };

  const byId = new Map(items.map((item) => [item.orderItemId, item]));
  let exceeded = false;
  for (const [orderItemId, quantity] of totals) {
    const item = byId.get(orderItemId);
    if (item === undefined) {
      throw new DomainError("UNKNOWN_ORDER_ITEM", `order item ${orderItemId} is not in the order`);
    }
    if (!isReasonAllowed(item.categoryExchangeable, reason)) {
      return { ok: false, reason: "NOT_EXCHANGEABLE" };
    }
    if (quantity + item.alreadyRequestedQuantity > item.quantity) exceeded = true;
  }
  if (exceeded) return { ok: false, reason: "QUANTITY_EXCEEDED" };
  return { ok: true };
}

// --- Refund -----------------------------------------------------------------

/**
 * Money to give back: Σ finalUnitPrice × quantity of the returned items.
 * Shipping is refunded only when `includeShipping` is set (e.g. shop's error).
 */
export function refundAmount(
  items: readonly { finalUnitPrice: number; quantity: number }[],
  options: { includeShipping: boolean; shippingFee: number } = {
    includeShipping: false,
    shippingFee: 0,
  },
): number {
  let total = 0;
  for (const item of items) {
    assertAmount(item.finalUnitPrice, "finalUnitPrice");
    assertAmount(item.quantity, "quantity");
    total += item.finalUnitPrice * item.quantity;
  }
  if (options.includeShipping) {
    assertAmount(options.shippingFee, "shippingFee");
    total += options.shippingFee;
  }
  return total;
}
