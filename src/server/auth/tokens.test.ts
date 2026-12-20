import { describe, expect, it } from "vitest";

import { LIMITS } from "@/shared/limits";
import { authTokenSchema } from "@/shared/schemas/auth";

import { TOKEN_TTL_MS, generateToken, hashToken, tokenExpiry } from "./tokens";

describe("auth tokens", () => {
  it("generates unique 256-bit base64url tokens that pass the schema", () => {
    const a = generateToken();
    const b = generateToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(authTokenSchema.safeParse(a).success).toBe(true);
  });

  it("hashes to a 64-char lower-case hex SHA-256 digest (the DB column)", () => {
    const h = hashToken("abc");
    expect(h).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(h).toHaveLength(LIMITS.TOKEN_HASH_LENGTH);
    expect(hashToken("abc")).toBe(h);
    expect(hashToken("abd")).not.toBe(h);
  });

  it("expires after 24 h (verification) and 1 h (reset)", () => {
    const now = new Date("2026-12-20T10:00:00Z");
    expect(tokenExpiry("EMAIL_VERIFICATION", now).toISOString()).toBe("2026-12-21T10:00:00.000Z");
    expect(tokenExpiry("PASSWORD_RESET", now).toISOString()).toBe("2026-12-20T11:00:00.000Z");
    expect(TOKEN_TTL_MS.PASSWORD_RESET).toBe(3_600_000);
  });
});
