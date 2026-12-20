import { describe, expect, it } from "vitest";

import { ORDER_TOKEN_TTL_MS, signOrderToken, verifyOrderToken } from "./order-token";

const SECRET = "test-secret-test-secret-test-secret-1234";
const NOW = 1_800_000_000_000;

describe("order token", () => {
  it("round-trips the order id before expiry", () => {
    const token = signOrderToken("cmorder123", SECRET, NOW);
    expect(verifyOrderToken(token, SECRET, NOW)).toBe("cmorder123");
    expect(verifyOrderToken(token, SECRET, NOW + ORDER_TOKEN_TTL_MS - 1)).toBe("cmorder123");
  });

  it("rejects an expired token", () => {
    const token = signOrderToken("cmorder123", SECRET, NOW);
    expect(verifyOrderToken(token, SECRET, NOW + ORDER_TOKEN_TTL_MS)).toBeNull();
  });

  it("rejects a token signed with another secret", () => {
    const token = signOrderToken("cmorder123", SECRET, NOW);
    expect(verifyOrderToken(token, `${SECRET}x`, NOW)).toBeNull();
  });

  it("rejects a tampered order id, expiry or signature", () => {
    const token = signOrderToken("cmorder123", SECRET, NOW);
    const [id, exp, sig] = token.split(".") as [string, string, string];
    expect(verifyOrderToken(`cmorder124.${exp}.${sig}`, SECRET, NOW)).toBeNull();
    expect(verifyOrderToken(`${id}.${Number(exp) + 1000}.${sig}`, SECRET, NOW)).toBeNull();
    const flipped = sig.slice(0, -1) + (sig.endsWith("A") ? "B" : "A");
    expect(verifyOrderToken(`${id}.${exp}.${flipped}`, SECRET, NOW)).toBeNull();
  });

  it.each([undefined, null, "", "abc", "a.b", "a.b.c.d", "x".repeat(400), "../x.1.sig"])(
    "rejects malformed input %j",
    (value) => {
      expect(verifyOrderToken(value, SECRET, NOW)).toBeNull();
    },
  );

  it("refuses to sign an id that could break the format", () => {
    expect(() => signOrderToken("a.b", SECRET, NOW)).toThrow(RangeError);
  });
});
