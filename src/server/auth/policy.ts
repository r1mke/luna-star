/**
 * Pure authorization rules (no I/O). Server-side guards and the login flow
 * use these; unit-tested in policy.test.ts.
 */
export type Role = "CUSTOMER" | "STAFF" | "OWNER";
export type LoginScope = "customer" | "admin";

export const ADMIN_ROLES: readonly Role[] = ["STAFF", "OWNER"];

export function isAdminRole(role: Role): boolean {
  return ADMIN_ROLES.includes(role);
}

/** Whether `role` satisfies a required admin role ("OWNER" > "STAFF"). */
export function hasAdminAccess(role: Role, required: "STAFF" | "OWNER" = "STAFF"): boolean {
  if (required === "OWNER") return role === "OWNER";
  return isAdminRole(role);
}

export type LoginCandidate = {
  role: Role;
  isBlocked: boolean;
  emailVerified: Date | null;
  passwordHash: string | null;
};

/**
 * Whether an account (whose password already matched) may start a session
 * in the given scope. Every "no" produces the same generic error.
 */
export function canStartSession(user: LoginCandidate, scope: LoginScope): boolean {
  if (user.isBlocked || !user.emailVerified || !user.passwordHash) return false;
  return scope === "admin" ? isAdminRole(user.role) : true;
}

/** A session token is valid while the user exists, is not blocked and the version matches. */
export function isSessionValid(
  user: { isBlocked: boolean; sessionVersion: number; emailVerified: Date | null } | null,
  tokenVersion: unknown,
): boolean {
  return (
    user !== null &&
    !user.isBlocked &&
    user.emailVerified !== null &&
    typeof tokenVersion === "number" &&
    tokenVersion === user.sessionVersion
  );
}
