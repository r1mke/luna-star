import type { NextConfig } from "next";
import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots";

import { env } from "./src/env";
import { contentSecurityPolicy } from "./src/server/security-headers";

// Headers are resolved at build time: SITE_INDEXABLE must be set for the build.
const indexable = env.SITE_INDEXABLE === "true";

const NOINDEX = { key: "X-Robots-Tag", value: "noindex, nofollow" };

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy({
      dev: env.NODE_ENV === "development",
      https: env.VERCEL === "1",
      cloudinary: Boolean(env.CLOUDINARY_CLOUD_NAME),
    }),
  },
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
  // Next streams title, description and canonical after <head> is sent. Google ignores a
  // canonical outside <head>, so Googlebot waits for them like the bots Next lists itself.
  htmlLimitedBots: new RegExp(`Googlebot|${HTML_LIMITED_BOT_UA_RE.source}`, "i"),
  images: {
    // Photos uploaded in the admin (src/server/uploads); only our own Cloudinary account.
    remotePatterns: env.CLOUDINARY_CLOUD_NAME
      ? [new URL(`https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/**`)]
      : [],
  },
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
