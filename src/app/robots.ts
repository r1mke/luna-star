import type { MetadataRoute } from "next";

import { env, isIndexable } from "@/env";

export default function robots(): MetadataRoute.Robots {
  if (!isIndexable()) {
    // Pre-launch / preview: keep the whole site out of search engines.
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] },
    sitemap: new URL("/sitemap.xml", env.NEXT_PUBLIC_SITE_URL).toString(),
  };
}
