import "server-only";

import { DELIVERED_STATUSES, manualNextStatuses, canMarkCodCollected } from "@/domain/order-admin";
import { transitionEffects } from "@/domain/order-status";
import type { OrderStatus } from "@/domain/types";
import { db } from "@/server/db";
import { notifySafely, onOrderStatusChanged } from "@/server/notifications";
import { releaseStock } from "@/server/stock";
import type { CodCollected, OrderNote, OrderStatusChange } from "@/shared/schemas/admin-orders";

import { AdminAbort, adminFailure, adminTransaction, type AdminResult } from "./admin-result";

/**
 * Order changes made by staff. Callers (server actions) have already checked
 * the role and parsed the input.
 *
 * A status change is a conditional update (`WHERE id AND status = from`), so
 * of two concurrent changes exactly one wins; the loser gets STALE and its
 * transaction (stock, history, flag) never happens.
 */
export async function changeOrderStatus(
  change: OrderStatusChange,
  actor: { id: string },
  now: Date = new Date(),
): Promise<AdminResult<{ productIds: string[] }>> {
  const { orderId, from, to } = change;
  if (!manualNextStatuses(from).includes(to)) return adminFailure("INVALID_TRANSITION");
  const effects = transitionEffects(from, to);
  if (effects.requiresTrackingNumber && (!change.trackingNumber || !change.courierName)) {
    return adminFailure("TRACKING_REQUIRED");
  }
  if (to === "CANCELLED" && !change.reason) return adminFailure("REASON_REQUIRED");
  const note = statusNote(change);

  const result = await adminTransaction("changeOrderStatus", async (tx) => {
    const { count } = await tx.order.updateMany({
      where: { id: orderId, status: from },
      data: {
        status: to,
        ...(to === "SHIPPED" && {
          shippedAt: now,
          courierName: change.courierName,
          trackingNumber: change.trackingNumber,
        }),
        ...(effects.setDeliveredAt && { deliveredAt: now }),
        ...(to === "CANCELLED" && { cancelledReason: change.reason }),
      },
    });
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        number: true,
        userId: true,
        items: { select: { variantId: true, productId: true, quantity: true } },
      },
    });
    if (!order) throw new AdminAbort("NOT_FOUND");
    if (count === 0) throw new AdminAbort("STALE");

    await tx.orderStatusEvent.create({
      data: { orderId, fromStatus: from, toStatus: to, actorUserId: actor.id, note },
    });

    if (effects.restockAll) {
      const reason = to === "REFUSED" ? "ORDER_REFUSED" : "ORDER_CANCELLED";
      await releaseStock(tx, order.items, reason, { orderId, actorUserId: actor.id });
    }
    // Guests have no account to flag; their history is matched by e-mail in the order view.
    if (effects.flagCustomerAsRefused && order.userId) {
      // An existing flag keeps its original reason.
      await tx.user.updateMany({
        where: { id: order.userId, isFlagged: false },
        data: { isFlagged: true, flaggedReason: `Odbijena pošiljka ${order.number}` },
      });
    }
    return {
      productIds: effects.restockAll ? [...new Set(order.items.map((i) => i.productId))] : [],
    };
  });

  if (result.ok) {
    // Only the cancellation reason is meant for the customer; other notes stay internal.
    const customerNote = to === "CANCELLED" ? change.reason : null;
    await notifySafely(() => onOrderStatusChanged({ orderId, from, to, note: customerNote }));
  }
  return result;
}

/** Internal history note. Customers see courier, tracking number and cancelledReason instead. */
function statusNote({ to, reason, courierName, trackingNumber }: OrderStatusChange) {
  if (to === "SHIPPED") return `${courierName}, broj pošiljke ${trackingNumber}`;
  return to === "CANCELLED" || to === "REFUSED" ? reason : null;
}

/** Marks cash on delivery as collected (or undoes it). Only for delivered orders. */
export async function setCodCollected(
  { orderId, collected }: CodCollected,
  now: Date = new Date(),
): Promise<AdminResult<null>> {
  const { count } = await db.order.updateMany({
    where: {
      id: orderId,
      status: { in: [...DELIVERED_STATUSES] },
      codCollectedAt: collected ? null : { not: null },
    },
    data: { codCollectedAt: collected ? now : null },
  });
  if (count > 0) return { ok: true, value: null };
  const order = await db.order.findUnique({ where: { id: orderId }, select: { status: true } });
  if (!order) return adminFailure("NOT_FOUND");
  return adminFailure(
    canMarkCodCollected(order.status as OrderStatus) ? "STALE" : "INVALID_TRANSITION",
  );
}

export async function saveOrderNote({
  orderId,
  internalNote,
}: OrderNote): Promise<AdminResult<null>> {
  const { count } = await db.order.updateMany({ where: { id: orderId }, data: { internalNote } });
  return count > 0 ? { ok: true, value: null } : adminFailure("NOT_FOUND");
}
