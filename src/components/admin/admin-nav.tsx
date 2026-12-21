"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/components/ui";

import { ADMIN_NAV_GROUPS, type AdminNavItem } from "./nav";
import { isActiveNavItem } from "./nav-active";

const GROUPS = Object.keys(ADMIN_NAV_GROUPS) as AdminNavItem["group"][];

/** Grouped admin links; the current section carries aria-current="page". */
export function AdminNav({
  items,
  onNavigate,
}: {
  items: readonly AdminNavItem[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin navigacija">
      {GROUPS.map((group) => {
        const links = items.filter((item) => item.group === group);
        if (links.length === 0) return null;
        return (
          <div key={group} className="mb-4">
            <p className="px-3 pb-1 text-xs font-semibold tracking-wider text-white/70 uppercase">
              {ADMIN_NAV_GROUPS[group]}
            </p>
            <ul>
              {links.map((item) => {
                const active = isActiveNavItem(item.href, pathname);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center rounded-sm border-l-2 px-3 text-sm font-semibold text-white focus-visible:outline-white",
                        active ? "border-gold bg-navy-hover" : "border-transparent",
                        !active && "hover:bg-navy-hover",
                      )}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
