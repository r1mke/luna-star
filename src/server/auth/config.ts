import "server-only";

import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { authSecret } from "@/env";
import { clientIp } from "@/server/rate-limit";

import type { LoginScope } from "./policy";
import { authenticate } from "./service";
import { SESSION_MAX_AGE_S, SESSION_UPDATE_AGE_S, useSecureCookies } from "./session-config";

/**
 * Auth.js (next-auth v5) with the Credentials provider and JWT sessions.
 *
 * - Credentials cannot use database sessions in Auth.js, so the encrypted JWT
 *   cookie carries only { sub, role, sv }. `getCurrentUser()` re-reads the
 *   user on every request and rejects the token when the user is blocked,
 *   unverified or `sessionVersion` changed (password reset revokes all).
 * - No `/api/auth/*` route handler is mounted: sign-in and sign-out run only
 *   through our server actions (Next.js checks Origin vs Host on every
 *   action, which is the CSRF protection for these POSTs), and `authorize`
 *   is reachable only from there. `authenticate()` applies rate limits.
 */
export class RateLimitedSignin extends CredentialsSignin {
  code = "rate_limited";
}

export const { auth, signIn, signOut } = NextAuth(() => ({
  secret: authSecret(),
  trustHost: true,
  useSecureCookies,
  session: { strategy: "jwt", maxAge: SESSION_MAX_AGE_S, updateAge: SESSION_UPDATE_AGE_S },
  pages: { signIn: "/prijava", error: "/prijava" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {}, scope: {} },
      async authorize(credentials, request) {
        const scope: LoginScope = credentials.scope === "admin" ? "admin" : "customer";
        const result = await authenticate({
          email: credentials.email,
          password: credentials.password,
          scope,
          ip: clientIp(request.headers),
        });
        if (result.status === "rate_limited") throw new RateLimitedSignin();
        if (result.status !== "ok") return null;
        return {
          id: result.user.id,
          role: result.user.role,
          sessionVersion: result.user.sessionVersion,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.role = user.role;
        token.sv = user.sessionVersion;
        // Never keep profile data in the cookie.
        delete token.email;
        delete token.name;
        delete token.picture;
      }
      return token;
    },
    // Server-side only (no client session endpoint is mounted): expose the
    // ids the guards need. Role is always re-read from the database.
    session({ session, token }) {
      return {
        expires: session.expires,
        user: { id: token.sub, sv: token.sv },
      } as unknown as typeof session;
    },
  },
  logger: {
    error(error) {
      // Failed logins are expected; never log them (they would include nothing
      // useful and the e-mail could end up in logs).
      if (error.name === "CredentialsSignin" || error instanceof CredentialsSignin) return;
      console.error("[auth]", error.name, error.message);
    },
    warn() {},
  },
}));
