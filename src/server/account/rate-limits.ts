import "server-only";

import { rateLimit } from "@/server/rate-limit";

const MIN = 60_000;

/** Per-customer limits of the account actions (CLAUDE.md rule 6). */
export const ACCOUNT_LIMITS = {
  /** Password-change attempts (guessing the current password). */
  password: { limit: 5, windowMs: 15 * MIN },
  /** Profile and address writes. */
  write: { limit: 30, windowMs: 10 * MIN },
  wishlist: { limit: 60, windowMs: MIN },
} as const;

export async function hitAccountLimit(
  name: keyof typeof ACCOUNT_LIMITS,
  userId: string,
): Promise<boolean> {
  return (await rateLimit(`account:${name}:${userId}`, ACCOUNT_LIMITS[name])).ok;
}
