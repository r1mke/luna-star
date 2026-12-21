import { describe, expect, it } from "vitest";

import { contentSecurityPolicy } from "./security-headers";

describe("contentSecurityPolicy", () => {
  it("is strict on the deployed site", () => {
    const csp = contentSecurityPolicy({ dev: false, https: true, cloudinary: true });
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("https://res.cloudinary.com");
    expect(csp).toContain("upgrade-insecure-requests");
    expect(csp).not.toContain("unsafe-eval");
  });

  it("allows eval and web sockets only in development", () => {
    const csp = contentSecurityPolicy({ dev: true, https: false, cloudinary: false });
    expect(csp).toContain("'unsafe-eval'");
    expect(csp).toContain("ws:");
    expect(csp).not.toContain("upgrade-insecure-requests");
    expect(csp).not.toContain("cloudinary");
  });
});
