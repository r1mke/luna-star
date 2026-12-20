import "server-only";

import { rateLimit } from "@/server/rate-limit";

/** Auth rate limits (CLAUDE.md rule 6). Keys never contain passwords. */
const MIN = 60_000;
const HOUR = 60 * MIN;

export const AUTH_LIMITS = {
  loginIp: { limit: 10, windowMs: 15 * MIN },
  loginEmail: { limit: 5, windowMs: 15 * MIN },
  adminLogin: { limit: 5, windowMs: 15 * MIN },
  registerIp: { limit: 5, windowMs: HOUR },
  /** Notices to an already registered address (silent when exceeded). */
  registerEmail: { limit: 3, windowMs: HOUR },
  forgotIp: { limit: 10, windowMs: HOUR },
  forgotEmail: { limit: 3, windowMs: HOUR },
  resendIp: { limit: 10, windowMs: HOUR },
  resendEmail: { limit: 3, windowMs: HOUR },
  /** Password attempts on one verification link, per IP. */
  verifyEmail: { limit: 5, windowMs: 15 * MIN },
} as const;

export type AuthLimitName = keyof typeof AUTH_LIMITS;

/** Counts one attempt against every listed bucket; ok only if all are within limits. */
export async function hitLimits(buckets: [AuthLimitName, string][]): Promise<boolean> {
  const results = await Promise.all(
    buckets.map(([name, id]) => rateLimit(`auth:${name}:${id}`, AUTH_LIMITS[name])),
  );
  return results.every((r) => r.ok);
}
