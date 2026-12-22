import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";

import { authSecret } from "@/env";
import { SLUG_PATTERN } from "@/domain/slug";
import { SESSION_COOKIE_NAME, useSecureCookies } from "@/server/auth/session-config";
import { lookupSlug } from "@/server/seo/slug-redirects";

const SHOP_ROUTES = [
  { prefix: "/proizvod/", kind: "PRODUCT", notFound: "/proizvod-nije-pronadjen" },
  // Deliberately not a route, so Next answers with the branded 404 page.
  { prefix: "/kategorija/", kind: "CATEGORY", notFound: "/stranica-ne-postoji" },
] as const;

/**
 * Real status codes for product and category addresses. The pages stream, so
 * by the time they know the slug is unknown a 200 has already been sent; here
 * an old address still gets a permanent redirect and an unknown one a 404.
 */
async function shopProxy(request: NextRequest): Promise<NextResponse | null> {
  const { pathname } = request.nextUrl;
  const route = SHOP_ROUTES.find((r) => pathname.startsWith(r.prefix));
  if (!route) return null;
  const slug = pathname.slice(route.prefix.length);
  try {
    const found = SLUG_PATTERN.test(slug)
      ? await lookupSlug(route.kind, slug)
      : ({ status: "gone" } as const);
    if (found.status === "moved") {
      const target = request.nextUrl.clone();
      target.pathname = `${route.prefix}${found.slug}`;
      return NextResponse.redirect(target, 308);
    }
    if (found.status === "gone") {
      return NextResponse.rewrite(new URL(route.notFound, request.url));
    }
  } catch {
    // The page itself reports database problems.
    console.error("slug lookup failed");
  }
  return NextResponse.next();
}

/**
 * First line of defence for /admin: requests without a valid admin session
 * cookie are redirected to /admin/prijava before any rendering. It only
 * checks the signed cookie (no database), so it is NOT the authorization:
 * every admin page, action and route handler still calls requireAdmin()
 * (src/server/auth/README.md).
 */
export async function proxy(request: NextRequest) {
  const shop = await shopProxy(request);
  if (shop) return shop;

  const { pathname, search } = request.nextUrl;
  if (pathname === "/admin/prijava" || pathname.startsWith("/admin/prijava/")) {
    return NextResponse.next();
  }

  const token = await getToken({
    req: request,
    secret: authSecret(),
    secureCookie: useSecureCookies,
    cookieName: SESSION_COOKIE_NAME,
    salt: SESSION_COOKIE_NAME,
  });
  if (token?.role === "STAFF" || token?.role === "OWNER") return NextResponse.next();

  const login = new URL("/admin/prijava", request.url);
  login.searchParams.set("redirect", `${pathname}${search}`);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: [
    "/admin",
    "/admin/:path*",
    // Full page loads only: in-app navigation and prefetching skip the lookup.
    { source: "/proizvod/:slug", missing: [{ type: "header", key: "rsc" }] },
    { source: "/kategorija/:slug", missing: [{ type: "header", key: "rsc" }] },
  ],
};
