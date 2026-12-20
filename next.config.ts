import type { NextConfig } from "next";

import { env } from "./src/env";

// Headers are resolved at build time: SITE_INDEXABLE must be set for the build.
const indexable = env.SITE_INDEXABLE === "true";

const NOINDEX = { key: "X-Robots-Tag", value: "noindex, nofollow" };

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: indexable ? securityHeaders : [...securityHeaders, NOINDEX],
      },
      // The admin panel is never indexable.
      { source: "/admin", headers: [NOINDEX] },
      { source: "/admin/:path*", headers: [NOINDEX] },
    ];
  },
};

export default nextConfig;
