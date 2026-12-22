import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { __testing, clientIp, rateLimit } from "./rate-limit";

// Unit tests run without environment variables; Redis is passed in where needed.
vi.mock("@/env", () => ({ env: {} }));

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

describe("rateLimit with Redis", () => {
  const redis = { url: "https://redis.example/", token: "test-token" };
  const opts = { limit: 2, windowMs: 1000 };
  const answer = (count: number) =>
    Response.json([{ result: null }, { result: count }, { result: 400 }]);

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses the shared count and sends only a hash of the key", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => answer(3));
    vi.stubGlobal("fetch", fetchMock);
    const result = await rateLimit("auth:loginEmail:kupac@example.com", opts, 100, redis);
    expect(result).toEqual({ ok: false, remaining: 0, resetAt: 500 });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://redis.example/multi-exec");
    expect(init?.body).not.toContain("kupac");
  });

  it.each([
    ["is unreachable", async () => Promise.reject(new Error("offline"))],
    ["answers with an error", async () => new Response("no", { status: 500 })],
    ["answers nonsense", async () => Response.json([])],
  ])("still limits from memory when Redis %s", async (_name, fetchMock) => {
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await rateLimit("k", opts, 0, redis)).ok).toBe(true);
    expect((await rateLimit("k", opts, 1, redis)).ok).toBe(true);
    expect((await rateLimit("k", opts, 2, redis)).ok).toBe(false);
  });
});

describe("clientIp", () => {
  it("takes the first forwarded address", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }))).toBe("1.2.3.4");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
