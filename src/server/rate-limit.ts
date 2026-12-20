import "server-only";

/**
 * Fixed-window rate limiter for public write endpoints (orders, auth,
 * exchange requests, contact). In-memory for now: per serverless instance, so
 * it is a best-effort guard. Phase 7 swaps the store for Upstash Redis behind
 * the same `rateLimit()` signature — callers don't change.
 *
 *   const rl = await rateLimit(`order:${ip}`, { limit: 5, windowMs: 10 * 60_000 });
 *   if (!rl.ok) return { error: "Previše pokušaja. Pokušajte ponovo za nekoliko minuta." };
 */
export type RateLimitResult = { ok: boolean; remaining: number; resetAt: number };

const buckets = new Map<string, { count: number; resetAt: number }>();
const MAX_KEYS = 10_000;

export async function rateLimit(
  key: string,
  { limit, windowMs }: { limit: number; windowMs: number },
  now: number = Date.now(),
): Promise<RateLimitResult> {
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    if (buckets.size >= MAX_KEYS) {
      for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
      if (buckets.size >= MAX_KEYS) buckets.clear();
    }
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  return {
    ok: bucket.count <= limit,
    remaining: Math.max(0, limit - bucket.count),
    resetAt: bucket.resetAt,
  };
}

/** Client IP from proxy headers (Vercel sets x-forwarded-for). */
export function clientIp(headers: Headers): string {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown"
  );
}

export const __testing = { reset: () => buckets.clear() };
