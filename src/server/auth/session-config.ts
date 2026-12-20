import { env } from "@/env";

/**
 * Session cookie settings shared by the Auth.js config and the proxy.
 * Production cookies are `__Secure-` prefixed, Secure, httpOnly, SameSite=Lax
 * (Auth.js defaults when useSecureCookies is true).
 */
export const useSecureCookies = env.NODE_ENV === "production";

/** 30 days; re-issued at most once a day while the user is active. */
export const SESSION_MAX_AGE_S = 30 * 24 * 60 * 60;
export const SESSION_UPDATE_AGE_S = 24 * 60 * 60;

export const SESSION_COOKIE_NAME = `${useSecureCookies ? "__Secure-" : ""}authjs.session-token`;
