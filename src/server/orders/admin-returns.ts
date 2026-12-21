import "server-only";

import { VOID_EXCHANGE_STATUSES } from "@/domain/exchange";
import { coveredQuantity } from "@/domain/exchange-request";
import {
  isShippingRefunded,
  orderStatusAfterReturn,
  planReturn,
  returnableQuantity,
} from "@/domain/order-admin";
import type { ExchangeStatus, ExchangeType, OrderStatus } from "@/domain/types";
import { notifySafely, onOrderStatusChanged } from "@/server/notifications";
import { releaseStock, type Tx } from "@/server/stock";
import type { RecordReturn } from "@/shared/schemas/admin-orders";

import { AdminAbort, adminTransaction, type AdminResult } from "./admin-result";

/**
 * Row lock on the order, always the FIRST lock of a transaction that touches
 * returned quantities or requests: order → request → stock. The customer's
 * create-request.ts takes the same lock, so a new request, a recorded return
 * and a refund of one order run one after another and never deadlock.
 */
export async function lockOrder(tx: Tx, orderId: string): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
}

/** Locks the order and loads what returns and refunds need. */
export async function lockOrderForReturn(tx: Tx, orderId: string) {
  await lockOrder(tx, orderId);
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      status: true,
      userId: true,
      shippingFee: true,
      items: {
        select: {
          id: true,
          variantId: true,
          productId: true,
          quantity: true,
          returnedQuantity: true,
          finalUnitPrice: true,
        },
      },
      exchangeRequests: {
        where: { status: { notIn: [...VOID_EXCHANGE_STATUSES] } },
        select: {
          type: true,
          status: true,
          refundAmount: true,
          items: {
            select: {
              orderItemId: true,
              quantity: true,
              orderItem: { select: { finalUnitPrice: true } },
            },
          },
        },
      },
    },
  });
  if (!order) throw new AdminAbort("NOT_FOUND");
  return order;
}

export type LockedOrder = Awaited<ReturnType<typeof lockOrderForReturn>>;

type RequestUnits = {
  type: ExchangeType;
  status: ExchangeStatus;
  items: readonly { orderItemId: string; quantity: number }[];
};

/** Units of one order item that are returned or in a request (same rule as the portal). */
export function itemCoverage(
  item: { id: string; returnedQuantity: number },
  requests: readonly RequestUnits[],
): number {
  return coveredQuantity(
    requests.flatMap(({ type, status, items }) =>
      items
        .filter((i) => i.orderItemId === item.id)
        .map(({ quantity }) => ({ type, status, quantity })),
    ),
    item.returnedQuantity,
  );
}

export const wasShippingRefunded = (order: {
  exchangeRequests: readonly {
    refundAmount: number | null;
    items: readonly { quantity: number; orderItem: { finalUnitPrice: number } }[];
  }[];
}): boolean =>
  isShippingRefunded(
    order.exchangeRequests.map((r) => ({
      refundAmount: r.refundAmount,
      items: r.items.map((i) => ({
        quantity: i.quantity,
        finalUnitPrice: i.orderItem.finalUnitPrice,
      })),
    })),
  );

/**
 * Adds returned units to the order items and moves the order to
 * PARTIALLY_RETURNED / RETURNED with a history entry. The order must be
 * locked; the conditional updates are the last line of defence.
 */
export async function applyReturnToOrder(
  tx: Tx,
  order: LockedOrder,
  returned: ReadonlyMap<string, number>,
  actorUserId: string,
): Promise<{ from: OrderStatus; to: OrderStatus }> {
  const to = orderStatusAfterReturn(order.status, order.items, returned);
  for (const item of order.items) {
    const quantity = returned.get(item.id);
    if (!quantity) continue;
    const { count } = await tx.orderItem.updateMany({
      where: { id: item.id, returnedQuantity: item.returnedQuantity },
      data: { returnedQuantity: { increment: quantity } },
    });
    if (count === 0) throw new AdminAbort("STALE");
  }
  const { count } = await tx.order.updateMany({
    where: { id: order.id, status: order.status },
    data: { status: to },
  });
  if (count === 0) throw new AdminAbort("STALE");
  await tx.orderStatusEvent.create({
    data: { orderId: order.id, fromStatus: order.status, toStatus: to, actorUserId },
  });
  return { from: order.status, to };
}

/**
 * Return recorded by staff directly on an order (goods brought to the shop,
 * money given back). It is stored as an already completed RETURN request, so
 * the condition per item, the refund and its method live in the same place as
 * customer requests: reports, the customer's statistics and later eligibility
 * checks need no special case.
 */
export async function recordReturn(
  input: RecordReturn,
  actor: { id: string },
  now: Date = new Date(),
): Promise<AdminResult<{ productIds: string[]; refundAmount: number; requestId: string }>> {
  const { orderId } = input;
  let change: { from: OrderStatus; to: OrderStatus } | undefined;

  const result = await adminTransaction("recordReturn", async (tx) => {
    const order = await lockOrderForReturn(tx, orderId);
    const items = order.items.map((item) => ({
      ...item,
      coveredQuantity: itemCoverage(item, order.exchangeRequests),
    }));
    // The form was filled in for another state (double submit, other staff member).
    for (const line of input.items) {
      const item = items.find((i) => i.id === line.orderItemId);
      if (item && returnableQuantity(item) !== line.seenReturnable) throw new AdminAbort("STALE");
    }

    const plan = planReturn({
      orderStatus: order.status,
      items,
      lines: input.items,
      includeShipping: input.includeShipping,
      shippingFee: order.shippingFee,
      shippingAlreadyRefunded: wasShippingRefunded(order),
    });

    const request = await tx.exchangeRequest.create({
      data: {
        orderId,
        userId: order.userId,
        type: "RETURN",
        status: "COMPLETED",
        reason: input.reason,
        internalNote: input.internalNote,
        refundAmount: plan.refundAmount,
        refundMethod: input.refundMethod,
        refundedAt: now,
        decidedAt: now,
        decidedByUserId: actor.id,
        items: {
          create: input.items.map(({ orderItemId, quantity, condition }) => ({
            orderItemId,
            quantity,
            condition,
          })),
        },
        events: {
          create: {
            toStatus: "COMPLETED",
            actorUserId: actor.id,
            note: "Povrat evidentiran na narudžbi",
          },
        },
      },
      select: { id: true },
    });

    change = await applyReturnToOrder(
      tx,
      order,
      new Map(input.items.map((l) => [l.orderItemId, l.quantity])),
      actor.id,
    );

    const byId = new Map(order.items.map((item) => [item.id, item]));
    const restocked = input.items
      .filter((l) => l.condition === "RESTOCK")
      .map((l) => ({ ...byId.get(l.orderItemId)!, quantity: l.quantity }));
    await releaseStock(tx, restocked, "RETURN_RESTOCK", {
      orderId,
      exchangeRequestId: request.id,
      actorUserId: actor.id,
    });

    return {
      productIds: [...new Set(restocked.map((i) => i.productId))],
      refundAmount: plan.refundAmount,
      requestId: request.id,
    };
  });

  if (result.ok && change) {
    const event = { orderId, ...change };
    await notifySafely(() => onOrderStatusChanged(event));
  }
  return result;
}
