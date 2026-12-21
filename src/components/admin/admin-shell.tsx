import Link from "next/link";
import type { ReactNode } from "react";

import { Skeleton, StarIcon } from "@/components/ui";
import { signOutAction } from "@/server/auth/actions";
import type { CurrentUser } from "@/server/auth/guards";
import { hasAdminAccess } from "@/server/auth/policy";

import { AdminDrawer } from "./admin-drawer";
import { AdminNav } from "./admin-nav";
import { ADMIN_NAV } from "./nav";

const ROLE_LABELS = { CUSTOMER: "Kupac", STAFF: "Radnik", OWNER: "Vlasnik" } as const;

/**
 * Admin frame: sidebar from 1024 px, top bar with a drawer below that. Pages
 * render their own <h1> and content into the padded area. Hiding owner-only
 * links is cosmetic; the pages and actions enforce the role themselves.
 */
export function AdminShell({ user, children }: { user: CurrentUser; children: ReactNode }) {
  const items = ADMIN_NAV.filter((item) => !item.ownerOnly || hasAdminAccess(user.role, "OWNER"));
  return (
    <Frame
      drawer={<AdminDrawer items={items} footer={<UserPanel user={user} />} />}
      nav={<AdminNav items={items} />}
      footer={<UserPanel user={user} />}
    >
      {children}
    </Frame>
  );
}

function Frame({
  drawer,
  nav,
  footer,
  children,
}: {
  drawer?: ReactNode;
  nav?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] print:block print:min-h-0">
      <div className="sticky top-0 z-40 flex min-h-14 items-center gap-2 bg-navy px-2 text-white lg:hidden print:hidden">
        <div className="size-11">{drawer}</div>
        <Brand />
      </div>
      <div className="hidden bg-navy text-white lg:block print:hidden">
        <div className="sticky top-0 flex h-dvh flex-col">
          <div className="px-4 py-4">
            <Brand />
          </div>
          <div className="flex-1 overflow-y-auto px-3">{nav}</div>
          <div className="border-t border-white/20 px-3 py-3">{footer}</div>
        </div>
      </div>
      <div className="mx-auto w-full max-w-7xl min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:max-w-none print:p-0">
        {children}
      </div>
    </div>
  );
}

function Brand() {
  return (
    <Link
      href="/admin"
      className="inline-flex min-h-11 items-center gap-2 font-serif text-xl font-semibold text-white focus-visible:outline-white"
    >
      <StarIcon size={16} className="text-gold" />
      Mavi Star admin
    </Link>
  );
}

function UserPanel({ user }: { user: CurrentUser }) {
  return (
    <div className="text-sm text-white">
      <p className="truncate px-3 font-semibold">{user.name ?? user.email}</p>
      <p className="px-3 text-white/80">{ROLE_LABELS[user.role]}</p>
      <div className="mt-1 flex items-center">
        <Link
          href="/"
          className="flex min-h-11 items-center px-3 underline underline-offset-4 focus-visible:outline-white"
        >
          Webshop
        </Link>
        <form action={signOutAction}>
          <input type="hidden" name="scope" value="admin" />
          <button
            type="submit"
            className="min-h-11 px-3 underline underline-offset-4 focus-visible:outline-white"
          >
            Odjavi se
          </button>
        </form>
      </div>
    </div>
  );
}

/** Same frame without data, shown while the session is being checked. */
export function AdminShellSkeleton() {
  return (
    <Frame>
      <div aria-busy="true">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="mt-6 h-64 w-full" />
      </div>
    </Frame>
  );
}
