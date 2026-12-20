import { createHash, randomBytes } from "node:crypto";

/**
 * Single-use auth tokens (e-mail verification, password reset).
 * The raw token goes only into the e-mailed link; the database stores its
 * SHA-256 hex digest, so a database leak does not leak usable links.
 */
export const TOKEN_TTL_MS = {
  EMAIL_VERIFICATION: 24 * 60 * 60 * 1000,
  PASSWORD_RESET: 60 * 60 * 1000,
} as const;

export type AuthTokenKind = keyof typeof TOKEN_TTL_MS;

/** 32 random bytes, base64url (43 chars). */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw, "utf8").digest("hex");
}

export function tokenExpiry(kind: AuthTokenKind, now: Date = new Date()): Date {
  return new Date(now.getTime() + TOKEN_TTL_MS[kind]);
}
