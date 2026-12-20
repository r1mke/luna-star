import "server-only";

import type { Prisma, StockMovementReason } from "@/generated/prisma/client";

/**
 * Atomic stock changes. Every function runs inside the caller's transaction
 * (`db.$transaction(async (tx) => …)`) and writes a StockMovement row for each
 * change, so the ledger and the stock can never disagree.
 *
 * Stock is never read-then-written: decrements are conditional updates
 * (`UPDATE … SET stock = stock - n WHERE id = … AND stock >= n`). Concurrent
 * transactions block on the row lock and re-check the condition, so the last
 * piece can be sold only once. On failure we throw and the caller's
 * transaction rolls back everything (including the order being created).
 */

export type Tx = Prisma.TransactionClient;

export type StockLine = { variantId: string; quantity: number };

/** What a stock change belongs to (stored on the StockMovement rows). */
export type StockRef = {
  orderId?: string;
  exchangeRequestId?: string;
  actorUserId?: string;
  note?: string;
};

export type ReserveReason = Extract<StockMovementReason, "ORDER_PLACED" | "EXCHANGE_RESERVED">;
export type ReleaseReason = Extract<
  StockMovementReason,
  "ORDER_CANCELLED" | "ORDER_REFUSED" | "RETURN_RESTOCK" | "EXCHANGE_RELEASED" | "EXCHANGE_RECEIVED"
>;

/** One or more variants do not have enough stock. Lists every such variant. */
export class OutOfStockError extends Error {
  readonly variantIds: readonly string[];

  constructor(variantIds: readonly string[]) {
    super(`Out of stock: ${variantIds.join(", ")}`);
    this.name = "OutOfStockError";
    this.variantIds = variantIds;
  }
}

export class VariantNotFoundError extends Error {
  readonly variantId: string;

  constructor(variantId: string) {
    super(`Variant not found: ${variantId}`);
    this.name = "VariantNotFoundError";
    this.variantId = variantId;
  }
}

/**
 * Merges duplicate variants and sorts by id. A fixed lock order prevents
 * deadlocks between transactions that touch the same variants.
 */
export function normalizeStockLines(items: readonly StockLine[]): StockLine[] {
  const totals = new Map<string, number>();
  for (const { variantId, quantity } of items) {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new RangeError(`Invalid quantity ${quantity} for variant ${variantId}`);
    }
    totals.set(variantId, (totals.get(variantId) ?? 0) + quantity);
  }
  return [...totals.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([variantId, quantity]) => ({ variantId, quantity }));
}

async function writeMovements(
  tx: Tx,
  lines: readonly StockLine[],
  sign: 1 | -1,
  reason: StockMovementReason,
  ref: StockRef,
): Promise<void> {
  if (lines.length === 0) return;
  await tx.stockMovement.createMany({
    data: lines.map(({ variantId, quantity }) => ({
      variantId,
      delta: sign * quantity,
      reason,
      orderId: ref.orderId,
      exchangeRequestId: ref.exchangeRequestId,
      actorUserId: ref.actorUserId,
      note: ref.note,
    })),
  });
}

/**
 * Atomically takes `quantity` pieces of each variant.
 * Throws OutOfStockError (listing all short variants) if any variant lacks
 * stock; the caller's transaction must then roll back.
 */
export async function reserveStock(
  tx: Tx,
  items: readonly StockLine[],
  ref: StockRef & { reason?: ReserveReason } = {},
): Promise<void> {
  const lines = normalizeStockLines(items);
  const short: string[] = [];

  for (const { variantId, quantity } of lines) {
    const { count } = await tx.variant.updateMany({
      where: { id: variantId, stock: { gte: quantity } },
      data: { stock: { decrement: quantity } },
    });
    if (count === 0) short.push(variantId);
  }

  if (short.length > 0) throw new OutOfStockError(short);
  await writeMovements(tx, lines, -1, ref.reason ?? "ORDER_PLACED", ref);
}

/** Puts pieces back (cancellation, refusal, restock after return, …). */
export async function releaseStock(
  tx: Tx,
  items: readonly StockLine[],
  reason: ReleaseReason,
  ref: StockRef = {},
): Promise<void> {
  const lines = normalizeStockLines(items);

  for (const { variantId, quantity } of lines) {
    const { count } = await tx.variant.updateMany({
      where: { id: variantId },
      data: { stock: { increment: quantity } },
    });
    if (count === 0) throw new VariantNotFoundError(variantId);
  }

  await writeMovements(tx, lines, 1, reason, ref);
}

/**
 * Manual admin correction by `delta` (positive or negative). A negative delta
 * never takes the stock below 0: it throws OutOfStockError instead.
 * Returns the new stock.
 */
export async function adjustStock(
  tx: Tx,
  variantId: string,
  delta: number,
  actorUserId: string | null,
  note?: string,
): Promise<number> {
  if (!Number.isInteger(delta) || delta === 0) {
    throw new RangeError(`Invalid stock adjustment ${delta}`);
  }

  const { count } = await tx.variant.updateMany({
    where: delta < 0 ? { id: variantId, stock: { gte: -delta } } : { id: variantId },
    data: { stock: { increment: delta } },
  });

  if (count === 0) {
    const exists = await tx.variant.count({ where: { id: variantId } });
    if (!exists) throw new VariantNotFoundError(variantId);
    throw new OutOfStockError([variantId]);
  }

  await tx.stockMovement.create({
    data: {
      variantId,
      delta,
      reason: "MANUAL_ADJUSTMENT",
      actorUserId: actorUserId ?? undefined,
      note,
    },
  });

  const variant = await tx.variant.findUniqueOrThrow({
    where: { id: variantId },
    select: { stock: true },
  });
  return variant.stock;
}
