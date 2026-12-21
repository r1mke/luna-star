import "server-only";

import type { Prisma } from "@/generated/prisma/client";

/**
 * Serializes changes to one customer's own collections (addresses, wishlist)
 * so limits and "exactly one default" hold under concurrent requests.
 */
export async function lockUser(tx: Prisma.TransactionClient, userId: string): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR NO KEY UPDATE`;
}
