import "server-only";

import { resolveConditions, resolveReplacements } from "@/domain/exchange-admin";
import { assertExchangeTransition, validateDecision } from "@/domain/exchange";
import { refundFor } from "@/domain/order-admin";
import type { ExchangeStatus, OrderStatus } from "@/domain/types";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import {
  notifySafely,
  onExchangeStatusChanged,
  onOrderStatusChanged,
} from "@/server/notifications";
import {
  AdminAbort,
  adminFailure,
  adminTransaction,
  type AdminResult,
} from "@/server/orders/admin-result";
import {
  applyReturnToOrder,
  lockOrder,
  lockOrderForReturn,
  wasShippingRefunded,
} from "@/server/orders/admin-returns";
import { releaseStock, reserveStock, type Tx } from "@/server/stock";
import type {
  ExchangeComplete,
  ExchangeDecisionInput,
  ExchangeNote,
  ExchangeReceived,
  ExchangeRefund,
  ExchangeShipment,
} from "@/shared/schemas/admin-exchanges";

/**
 * Processing of customers' exchange and return requests by staff.
 *
 * Every step locks the order, then moves the request with a conditional update
 * (`WHERE id AND status = from`), then touches stock: of two concurrent steps
 * one wins and the other gets STALE, so stock is never moved twice. The lock
 * order (order → request → stock) is shared with create-request.ts.
 *
 * What each type does to the order:
 * - RETURN: receiving the goods (not approval or refund) raises `returnedQuantity` and moves the order
 *   to PARTIALLY_RETURNED / RETURNED; money is refunded in the next step.
 * - EXCHANGE: the order keeps its status and `returnedQuantity`. The customer
 *   still owns (and has paid for) goods of the same value, so an exchange must
 *   not look like lost revenue. The units are tracked by the request itself:
 *   all quantities in non-rejected requests are excluded from further returns.
 *
 * Stock: approving an exchange takes the new variant (EXCHANGE_RESERVED), which
 * expire.ts puts back when the customer's item does not arrive in time;
 * receiving puts the old one back (EXCHANGE_RECEIVED or RETURN_RESTOCK) unless
 * it is written off, which leaves stock alone and is recorded on the item.
 */

type Actor = { id: string };

const itemSelect = {
  id: true,
  quantity: true,
  newVariantId: true,
  orderItem: { select: { id: true, variantId: true, productId: true, finalUnitPrice: true } },
} satisfies Prisma.ExchangeRequestItemSelect;

/** Moves the request on (or throws STALE), writes history and returns the request. */
export async function transition(
  tx: Tx,
  {
    requestId,
    from,
    to,
    actor,
    data = {},
    note,
  }: {
    requestId: string;
    from: ExchangeStatus;
    to: ExchangeStatus;
    /** null: the system (automatic expiry). */
    actor: Actor | null;
    data?: Prisma.ExchangeRequestUncheckedUpdateManyInput;
    note?: string;
  },
) {
  const target = await tx.exchangeRequest.findUnique({
    where: { id: requestId },
    select: { orderId: true },
  });
  if (!target) throw new AdminAbort("NOT_FOUND");
  await lockOrder(tx, target.orderId);
  const { count } = await tx.exchangeRequest.updateMany({
    where: { id: requestId, status: from },
    data: { ...data, status: to },
  });
  const request = await tx.exchangeRequest.findUniqueOrThrow({
    where: { id: requestId },
    select: { id: true, type: true, orderId: true, items: { select: itemSelect } },
  });
  if (count === 0) throw new AdminAbort("STALE");
  // The type never changes, so checking it after the guarded update is safe.
  assertExchangeTransition(request.type, from, to);
  await tx.exchangeStatusEvent.create({
    data: { requestId, fromStatus: from, toStatus: to, actorUserId: actor?.id, note },
  });
  return request;
}

export const notifyExchange = (requestId: string, from: ExchangeStatus, to: ExchangeStatus) =>
  notifySafely(() => onExchangeStatusChanged({ requestId, from, to }));

/** Approve (an exchange reserves the new variants atomically) or reject with a message. */
export async function decideExchange(
  input: ExchangeDecisionInput,
  actor: Actor,
  now: Date = new Date(),
): Promise<AdminResult<{ productIds: string[] }>> {
  const { requestId } = input;
  const to = input.decision === "APPROVE" ? "APPROVED" : "REJECTED";

  const result = await adminTransaction("decideExchange", async (tx) => {
    const { message } = validateDecision(input);
    const request = await transition(tx, {
      requestId,
      from: "PENDING",
      to,
      actor,
      data: { decisionMessage: message, decidedAt: now, decidedByUserId: actor.id },
    });
    if (to === "REJECTED" || request.type === "RETURN") return { productIds: [] };

    const chosen = await tx.variant.findMany({
      where: { id: { in: input.replacements.map((r) => r.newVariantId) } },
      select: { id: true, productId: true },
    });
    const replacements = resolveReplacements(
      request.items.map((item) => ({
        itemId: item.id,
        productId: item.orderItem.productId,
        quantity: item.quantity,
        newVariantId: item.newVariantId,
      })),
      input.replacements,
      new Map(chosen.map((v) => [v.id, v.productId])),
    );
    for (const { itemId, variantId } of replacements) {
      const before = request.items.find((item) => item.id === itemId)!;
      if (before.newVariantId !== variantId) {
        await tx.exchangeRequestItem.update({
          where: { id: itemId },
          data: { newVariantId: variantId },
        });
      }
    }
    await reserveStock(tx, replacements, {
      reason: "EXCHANGE_RESERVED",
      orderId: request.orderId,
      exchangeRequestId: requestId,
      actorUserId: actor.id,
    });
    return { productIds: [...new Set(request.items.map((i) => i.orderItem.productId))] };
  });

  if (result.ok) await notifyExchange(requestId, "PENDING", to);
  return result;
}

/** The customer's items arrived: condition per item, stock, and for returns the order itself. */
export async function receiveExchangeItems(
  input: ExchangeReceived,
  actor: Actor,
): Promise<AdminResult<{ productIds: string[] }>> {
  const { requestId } = input;
  let orderChange: { orderId: string; from: OrderStatus; to: OrderStatus } | undefined;

  const result = await adminTransaction("receiveExchangeItems", async (tx) => {
    const request = await transition(tx, {
      requestId,
      from: "APPROVED",
      to: "ITEM_RECEIVED",
      actor,
    });
    const conditions = resolveConditions(
      request.items.map((item) => item.id),
      input.items,
    );
    for (const [id, condition] of conditions) {
      await tx.exchangeRequestItem.update({ where: { id }, data: { condition } });
    }

    if (request.type === "RETURN") {
      const order = await lockOrderForReturn(tx, request.orderId);
      const returned = new Map<string, number>();
      for (const { orderItem, quantity } of request.items) {
        returned.set(orderItem.id, (returned.get(orderItem.id) ?? 0) + quantity);
      }
      const change = await applyReturnToOrder(tx, order, returned, actor.id);
      orderChange = { orderId: order.id, ...change };
    }

    const restocked = request.items.filter((item) => conditions.get(item.id) === "RESTOCK");
    await releaseStock(
      tx,
      restocked.map((item) => ({
        variantId: item.orderItem.variantId,
        quantity: item.quantity,
      })),
      request.type === "RETURN" ? "RETURN_RESTOCK" : "EXCHANGE_RECEIVED",
      { orderId: request.orderId, exchangeRequestId: requestId, actorUserId: actor.id },
    );
    return { productIds: [...new Set(restocked.map((i) => i.orderItem.productId))] };
  });

  if (result.ok) {
    await notifyExchange(requestId, "APPROVED", "ITEM_RECEIVED");
    const change = orderChange;
    if (change) await notifySafely(() => onOrderStatusChanged(change));
  }
  return result;
}

/** Exchange: the replacement was handed to the courier. */
export async function shipReplacement(
  { requestId, trackingNumber }: ExchangeShipment,
  actor: Actor,
): Promise<AdminResult<null>> {
  const result = await adminTransaction("shipReplacement", async (tx) => {
    await transition(tx, {
      requestId,
      from: "ITEM_RECEIVED",
      to: "NEW_SHIPMENT_SENT",
      actor,
      data: { newTrackingNumber: trackingNumber },
      note: `Broj pošiljke ${trackingNumber}`,
    });
    return null;
  });
  if (result.ok) await notifyExchange(requestId, "ITEM_RECEIVED", "NEW_SHIPMENT_SENT");
  return result;
}

/** Return: money was given back. The amount comes from the order's price snapshot. */
export async function refundReturn(
  { requestId, refundMethod, includeShipping }: ExchangeRefund,
  actor: Actor,
  now: Date = new Date(),
): Promise<AdminResult<{ refundAmount: number }>> {
  const result = await adminTransaction("refundReturn", async (tx) => {
    const request = await transition(tx, {
      requestId,
      from: "ITEM_RECEIVED",
      to: "REFUNDED",
      actor,
    });
    // The order lock keeps two refunds of one order from both including shipping.
    const order = await lockOrderForReturn(tx, request.orderId);
    const refundAmount = refundFor({
      items: request.items.map((item) => ({
        finalUnitPrice: item.orderItem.finalUnitPrice,
        quantity: item.quantity,
      })),
      includeShipping,
      shippingFee: order.shippingFee,
      shippingAlreadyRefunded: wasShippingRefunded(order),
    });
    await tx.exchangeRequest.update({
      where: { id: requestId },
      data: { refundAmount, refundMethod, refundedAt: now },
    });
    return { refundAmount };
  });
  if (result.ok) await notifyExchange(requestId, "ITEM_RECEIVED", "REFUNDED");
  return result;
}

/** Last step of both types. */
export async function completeExchange(
  { requestId }: ExchangeComplete,
  actor: Actor,
): Promise<AdminResult<null>> {
  const request = await db.exchangeRequest.findUnique({
    where: { id: requestId },
    select: { type: true },
  });
  if (!request) return adminFailure("NOT_FOUND");
  const from = request.type === "EXCHANGE" ? "NEW_SHIPMENT_SENT" : "REFUNDED";

  const result = await adminTransaction("completeExchange", async (tx) => {
    await transition(tx, { requestId, from, to: "COMPLETED", actor });
    return null;
  });
  if (result.ok) await notifyExchange(requestId, from, "COMPLETED");
  return result;
}

export async function saveExchangeNote({
  requestId,
  internalNote,
}: ExchangeNote): Promise<AdminResult<null>> {
  const { count } = await db.exchangeRequest.updateMany({
    where: { id: requestId },
    data: { internalNote },
  });
  return count > 0 ? { ok: true, value: null } : adminFailure("NOT_FOUND");
}
