"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/components/ui";

const ITEMS = [
  { href: "/moj-nalog", label: "Pregled" },
  { href: "/moj-nalog/narudzbe", label: "Narudžbe" },
  { href: "/moj-nalog/zahtjevi", label: "Zahtjevi" },
  { href: "/moj-nalog/adrese", label: "Adrese" },
  { href: "/moj-nalog/lista-zelja", label: "Lista želja" },
  { href: "/moj-nalog/podaci", label: "Podaci" },
  { href: "/odjava", label: "Odjava" },
] as const;

const isActive = (href: string, pathname: string | null) =>
  pathname !== null &&
  (href === "/moj-nalog"
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`));

/** Account menu: a wrapping row of links on phones/tablets, a side column from lg. */
export function AccountNavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Moj nalog">
      <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-0 lg:border-t lg:border-line">
        {ITEMS.map(({ href, label }) => {
          const active = isActive(href, pathname);
          return (
            <li key={href} className="lg:border-b lg:border-line">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center border px-3.5 text-sm font-semibold lg:min-h-12 lg:border-0",
                  active
                    ? "border-navy bg-navy text-white"
                    : "border-[#D9D3C9] text-navy hover:bg-cream",
                )}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Reads the path at request time: render inside <Suspense>. */
export function AccountNav() {
  return <AccountNavLinks pathname={usePathname()} />;
}
