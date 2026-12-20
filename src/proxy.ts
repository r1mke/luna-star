import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";

import { authSecret } from "@/env";
import { SESSION_COOKIE_NAME, useSecureCookies } from "@/server/auth/session-config";

/**
 * First line of defence for /admin: requests without a valid admin session
 * cookie are redirected to /admin/prijava before any rendering. It only
 * checks the signed cookie (no database), so it is NOT the authorization:
 * every admin page, action and route handler still calls requireAdmin()
 * (src/server/auth/README.md).
 */
export async function proxy(request: NextRequest) {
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
  matcher: ["/admin", "/admin/:path*"],
};
