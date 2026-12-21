import "server-only";

import { reservationCutoff } from "@/domain/exchange";
import { db } from "@/server/db";
import { adminTransaction } from "@/server/orders/admin-result";
import { releaseStock } from "@/server/stock";

import { notifyExchange, transition } from "./admin";

/** Requests per run; the rest waits for the next one. */
const BATCH = 100;

/**
 * Closes approved exchanges whose item did not arrive in time and returns the
 * reserved replacements to stock. Each request has its own transaction with
 * the same lock and guarded update as the staff's steps: if staff receive the
 * item at the same moment, exactly one of the two happens.
 */
export async function expireReservations(
  now: Date,
): Promise<{ expired: number; failed: number; productIds: string[] }> {
  const due = await db.exchangeRequest.findMany({
    where: { type: "EXCHANGE", status: "APPROVED", decidedAt: { lte: reservationCutoff(now) } },
    orderBy: { decidedAt: "asc" },
    take: BATCH,
    select: { id: true },
  });

  let expired = 0;
  let failed = 0;
  const productIds = new Set<string>();
  for (const { id: requestId } of due) {
    const result = await adminTransaction("expireReservations", async (tx) => {
      const request = await transition(tx, {
        requestId,
        from: "APPROVED",
        to: "EXPIRED",
        actor: null,
        note: "Artikal nije stigao u roku, rezervacija je automatski poništena",
      });
      await releaseStock(
        tx,
        request.items.flatMap(({ newVariantId, quantity }) =>
          newVariantId ? [{ variantId: newVariantId, quantity }] : [],
        ),
        "EXCHANGE_RELEASED",
        { orderId: request.orderId, exchangeRequestId: requestId },
      );
      return request.items.map((i) => i.orderItem.productId);
    });
    if (result.ok) {
      expired++;
      result.value.forEach((id) => productIds.add(id));
      await notifyExchange(requestId, "APPROVED", "EXPIRED");
    } else if (result.code !== "STALE") {
      failed++;
    }
  }
  return { expired, failed, productIds: [...productIds] };
}
