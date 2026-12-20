import { beforeEach, describe, expect, it } from "vitest";

import { __testing, clientIp, rateLimit } from "./rate-limit";

beforeEach(() => __testing.reset());

describe("rateLimit", () => {
  it("allows up to the limit within a window, then blocks", async () => {
    const opts = { limit: 2, windowMs: 1000 };
    expect((await rateLimit("k", opts, 0)).ok).toBe(true);
    expect((await rateLimit("k", opts, 10)).ok).toBe(true);
    expect((await rateLimit("k", opts, 20)).ok).toBe(false);
  });

  it("resets after the window and keeps keys separate", async () => {
    const opts = { limit: 1, windowMs: 1000 };
    await rateLimit("a", opts, 0);
    expect((await rateLimit("b", opts, 1)).ok).toBe(true);
    expect((await rateLimit("a", opts, 1001)).ok).toBe(true);
  });
});

describe("clientIp", () => {
  it("takes the first forwarded address", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }))).toBe("1.2.3.4");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
