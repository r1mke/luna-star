import { createHash } from "node:crypto";

export type RedisConfig = { url: string; token: string };
export type WindowHit = { count: number; resetAt: number };

/** A slow or broken Redis must not hold up a checkout; the caller falls back to memory. */
const TIMEOUT_MS = 1_000;

/**
 * Counts one hit in a fixed window through Upstash's REST API. The three
 * commands run as one transaction, so parallel requests never share a count
 * and a key can never be left without an expiry. Throws on any failure.
 *
 * Keys contain e-mail and IP addresses, so only their hash leaves the server.
 */
export async function redisHit(
  { url, token }: RedisConfig,
  key: string,
  windowMs: number,
  now: number,
): Promise<WindowHit> {
  const id = `rl:${createHash("sha256").update(key).digest("hex")}`;
  const response = await fetch(`${url.replace(/\/$/, "")}/multi-exec`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify([
      ["SET", id, 0, "PX", windowMs, "NX"],
      ["INCR", id],
      ["PTTL", id],
    ]),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Redis answered ${response.status}`);
  const results = (await response.json()) as { result?: unknown }[];
  const count = results[1]?.result;
  const ttl = results[2]?.result;
  if (typeof count !== "number" || typeof ttl !== "number") {
    throw new Error("Unexpected Redis answer");
  }
  return { count, resetAt: now + Math.max(0, ttl) };
}
