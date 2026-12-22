"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { cn, StarIcon } from "@/components/ui";
import type { NavItem } from "@/server/catalog/navigation";

import { ChevronDownIcon } from "./icons";

/**
 * Desktop main navigation. Categories with subcategories open a panel on
 * hover, or with the chevron button (keyboard/touch); Esc and clicking
 * outside close it.
 */
export function MegaMenu({ items, pathname }: { items: NavItem[]; pathname: string | null }) {
  const [open, setOpen] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const baseId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const button = navRef.current?.querySelector<HTMLButtonElement>(`[data-menu="${open}"]`);
      setOpen(null);
      button?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      if (!navRef.current?.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <nav ref={navRef} aria-label="Glavna navigacija" className="relative hidden lg:block">
      <ul className="flex flex-wrap items-center justify-center gap-x-6">
        {items.map((item) => {
          const isOpen = open === item.href;
          const panelId = `${baseId}-${item.href.replace(/\W/g, "")}`;
          const active =
            pathname !== null && (pathname === item.href || pathname.startsWith(`${item.href}-`));
          return (
            <li
              key={item.href}
              className="flex items-center"
              onMouseEnter={() => item.children.length > 0 && setOpen(item.href)}
              onMouseLeave={() => setOpen((cur) => (cur === item.href ? null : cur))}
            >
              <Link
                href={item.href}
                onClick={() => setOpen(null)}
                aria-current={pathname === item.href ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center border-b-2 text-[13px] font-semibold tracking-[0.06em] uppercase",
                  active ? "border-gold" : "border-transparent",
                  item.tone === "sale" ? "text-sale" : "text-navy hover:text-navy-hover",
                )}
              >
                {item.label}
              </Link>
              {item.children.length > 0 && (
                <>
                  <button
                    type="button"
                    data-menu={item.href}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    aria-label={`Podkategorije: ${item.label}`}
                    onClick={() => setOpen(isOpen ? null : item.href)}
                    className="flex h-11 w-6 items-center justify-center text-muted"
                  >
                    <ChevronDownIcon
                      className={cn("transition-transform", isOpen && "rotate-180")}
                    />
                  </button>
                  <div
                    id={panelId}
                    hidden={!isOpen}
                    className="absolute inset-x-0 top-full z-40 border-t border-line bg-white shadow-lg"
                  >
                    <div className="mx-auto flex max-w-7xl gap-10 px-8 py-6">
                      <div className="w-44 shrink-0">
                        <p className="flex items-center gap-2 font-serif text-3xl font-medium">
                          {item.label}
                          <StarIcon size={12} className="text-gold" />
                        </p>
                        <Link
                          href={item.href}
                          onClick={() => setOpen(null)}
                          className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
                        >
                          Pogledaj sve
                        </Link>
                      </div>
                      <ul className="grid grid-cols-[repeat(3,auto)] gap-x-12">
                        {item.children.map((child) => (
                          <li key={child.href}>
                            <Link
                              href={child.href}
                              onClick={() => setOpen(null)}
                              className="flex min-h-11 items-center text-sm text-muted hover:text-navy"
                            >
                              {child.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** MegaMenu with the current path highlighted (render inside <Suspense>). */
export function ActiveMegaMenu({ items }: { items: NavItem[] }) {
  return <MegaMenu items={items} pathname={usePathname()} />;
}
