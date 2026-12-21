import "server-only";

import { moderationDenial } from "@/domain/customers";
import type { Role } from "@/server/auth/policy";
import { AdminAbort, adminTransaction, type AdminResult } from "@/server/orders/admin-result";
import type { Tx } from "@/server/stock";
import type { CustomerBlock, CustomerFlag } from "@/shared/schemas/admin-customers";

type Actor = { id: string; role: Role };

/** Loads the target and enforces who may moderate whom (domain/customers.ts). */
async function moderatedUser(tx: Tx, userId: string, actor: Actor) {
  // Locked so the role cannot change between this check and the update.
  await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR NO KEY UPDATE`;
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, isBlocked: true },
  });
  if (!user) throw new AdminAbort("NOT_FOUND");
  const denial = moderationDenial(actor, user);
  if (denial) throw new AdminAbort(denial === "SELF" ? "FORBIDDEN_SELF" : "FORBIDDEN_ADMIN");
  return user;
}

/** Marks a customer as problematic (with a reason) or removes the mark. */
export function setCustomerFlag(
  { userId, flagged, reason }: CustomerFlag,
  actor: Actor,
): Promise<AdminResult<null>> {
  return adminTransaction("setCustomerFlag", async (tx) => {
    await moderatedUser(tx, userId, actor);
    await tx.user.update({
      where: { id: userId },
      data: { isFlagged: flagged, flaggedReason: flagged ? reason : null },
    });
    return null;
  });
}

/** Blocks or unblocks an account. Both bump sessionVersion, so old sessions never come back. */
export function setCustomerBlocked(
  { userId, blocked }: CustomerBlock,
  actor: Actor,
): Promise<AdminResult<null>> {
  return adminTransaction("setCustomerBlocked", async (tx) => {
    const user = await moderatedUser(tx, userId, actor);
    if (user.isBlocked === blocked) throw new AdminAbort("STALE");
    await tx.user.update({
      where: { id: userId },
      data: { isBlocked: blocked, sessionVersion: { increment: 1 } },
    });
    return null;
  });
}
