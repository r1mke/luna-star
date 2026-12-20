import "server-only";

import type { Prisma, PrismaClient } from "@/generated/prisma/client";

import { formatOrderNumber } from "./order-number-format";

export { formatOrderNumber };

/**
 * Next order number ("MS-000001") from the Postgres sequence `order_number_seq`.
 *
 * Sequences are concurrency-safe and never hand out the same value twice.
 * They are not transactional, so a rolled-back order leaves a gap in the
 * numbering; that is acceptable (numbers stay unique and increasing).
 */
export async function nextOrderNumber(
  tx: Prisma.TransactionClient | PrismaClient,
): Promise<string> {
  const rows = await tx.$queryRaw<{ n: bigint }[]>`SELECT nextval('order_number_seq') AS n`;
  const n = rows[0]?.n;
  if (n === undefined) throw new Error("order_number_seq returned no value");
  return formatOrderNumber(n);
}
