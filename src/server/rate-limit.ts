import "server-only";

import { env } from "@/env";

import { redisHit, type RedisConfig, type WindowHit } from "./rate-limit-redis";

/**
 * Fixed-window rate limiter for public write endpoints (orders, auth,
 * exchange requests, search). With UPSTASH_REDIS_REST_* set the counters are
 * shared by all serverless instances; without them, or while Redis is
 * unreachable, each instance counts in its own memory (best effort).
 *
 *   const rl = await rateLimit(`order:${ip}`, { limit: 5, windowMs: 10 * 60_000 });
 *   if (!rl.ok) return { error: "Previše pokušaja. Pokušajte ponovo za nekoliko minuta." };
 */
export type RateLimitResult = { ok: boolean; remaining: number; resetAt: number };

const buckets = new Map<string, WindowHit>();
const MAX_KEYS = 10_000;

function memoryHit(key: string, windowMs: number, now: number): WindowHit {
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
  return bucket;
}

const redisFromEnv = (): RedisConfig | null =>
  env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
    ? { url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN }
    : null;

export async function rateLimit(
  key: string,
  { limit, windowMs }: { limit: number; windowMs: number },
  now: number = Date.now(),
  redis: RedisConfig | null = redisFromEnv(),
): Promise<RateLimitResult> {
  // Counted in memory as well, so an outage does not start from zero.
  let hit = memoryHit(key, windowMs, now);
  if (redis) {
    try {
      hit = await redisHit(redis, key, windowMs, now);
    } catch (error) {
      // Only the error's name: messages could contain the address or the key.
      console.error("rate limit: Redis failed, using memory", (error as Error).name);
    }
  }
  return {
    ok: hit.count <= limit,
    remaining: Math.max(0, limit - hit.count),
    resetAt: hit.resetAt,
  };
}

/** Client IP from proxy headers (Vercel sets x-forwarded-for). */
export function clientIp(headers: Headers): string {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown"
  );
}

export const __testing = { reset: () => buckets.clear() };
