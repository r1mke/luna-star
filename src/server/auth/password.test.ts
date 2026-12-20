import { describe, expect, it } from "vitest";

import { hashPassword, verifyAgainstDummy, verifyPassword } from "./password";

describe("password hashing", () => {
  it("uses argon2id with OWASP parameters and verifies", async () => {
    const hash = await hashPassword("moja duga lozinka");
    expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(await verifyPassword(hash, "moja duga lozinka")).toBe(true);
    expect(await verifyPassword(hash, "pogrešna lozinka")).toBe(false);
  });

  it("never throws on a malformed hash", async () => {
    expect(await verifyPassword("not-a-hash", "x")).toBe(false);
  });

  it("dummy verification always fails", async () => {
    expect(await verifyAgainstDummy("dummy-password-for-constant-time-checks")).toBe(false);
  });
});
