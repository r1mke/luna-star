/**
 * Signed, short-lived token proving "this browser just placed order X". Stored
 * in an httpOnly cookie after checkout; the confirmation page shows personal
 * order details only when the token verifies (no IDOR via guessed numbers).
 *
 * Format: `<orderId>.<expiresAtMs>.<base64url HMAC-SHA256(orderId.expiresAtMs)>`.
 * Pure (secret and time are passed in), so it is unit-testable.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const ORDER_COOKIE_NAME = "ms_order";
/** 2 hours: enough to revisit/refresh the confirmation page, short enough to not linger. */
export const ORDER_TOKEN_TTL_MS = 2 * 60 * 60 * 1000;

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

function mac(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function signOrderToken(orderId: string, secret: string, now: number): string {
  if (!ID_PATTERN.test(orderId)) throw new RangeError("invalid order id");
  const payload = `${orderId}.${now + ORDER_TOKEN_TTL_MS}`;
  return `${payload}.${mac(payload, secret)}`;
}

/** The order id when the token is authentic and not expired, otherwise null. */
export function verifyOrderToken(
  token: string | undefined | null,
  secret: string,
  now: number,
): string | null {
  if (!token || token.length > 300) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [orderId, expiresRaw, signature] = parts as [string, string, string];
  if (!ID_PATTERN.test(orderId) || !/^\d{1,15}$/.test(expiresRaw)) return null;

  const expected = Buffer.from(mac(`${orderId}.${expiresRaw}`, secret));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  if (Number(expiresRaw) <= now) return null;
  return orderId;
}
