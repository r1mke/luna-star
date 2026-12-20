import "server-only";

import { io } from "next/cache";
import { redirect } from "next/navigation";
import { cache } from "react";

import { db } from "@/server/db";

import { auth } from "./config";
import { hasAdminAccess, isSessionValid, type Role } from "./policy";
import { safeRedirect } from "./redirect";

/**
 * Server-side authorization (CLAUDE.md rule 5). See README.md: every admin
 * page, server action and route handler calls `requireAdmin()` itself;
 * the proxy and the admin layout are only a first line.
 */
export type CurrentUser = {
  id: string;
  email: string;
  name: string | null;
  role: Role;
};

/** The signed-in user, re-validated against the database (once per request). */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // Auth.js reads the clock and crypto.getRandomValues(): request-time only.
  await io();
  const session = await auth();
  const token = session?.user as { id?: unknown; sv?: unknown } | undefined;
  if (!token || typeof token.id !== "string") return null;

  const user = await db.user.findUnique({
    where: { id: token.id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isBlocked: true,
      emailVerified: true,
      sessionVersion: true,
    },
  });
  if (!user || !isSessionValid(user, token.sv)) return null;
  return { id: user.id, email: user.email, name: user.name, role: user.role };
});

/** Customer area: redirects anonymous users to /prijava (returning to `returnTo` after login). */
export async function requireUser({ returnTo }: { returnTo?: string } = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    const back = returnTo ? `?redirect=${encodeURIComponent(safeRedirect(returnTo))}` : "";
    redirect(`/prijava${back}`);
  }
  return user;
}

/**
 * Admin area: anonymous users and customers go to /admin/prijava; with
 * `role: "OWNER"`, staff are sent back to the dashboard.
 */
export async function requireAdmin({
  role = "STAFF",
}: { role?: "STAFF" | "OWNER" } = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || !hasAdminAccess(user.role, "STAFF")) redirect("/admin/prijava");
  if (!hasAdminAccess(user.role, role)) redirect("/admin");
  return user;
}
