"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { cn } from "@/components/ui";
import type { NavItem } from "@/server/catalog/navigation";

import { ChevronDownIcon, CloseIcon, MenuIcon } from "./icons";
import { useFocusTrap } from "./use-focus-trap";

/** Hamburger button + slide-in drawer (phone/tablet). Esc, backdrop and links close it. */
export function MobileMenu({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const titleId = useId();

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  useFocusTrap(panelRef, open, close);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label="Meni"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(true)}
        className="flex size-11 items-center justify-center text-navy lg:hidden"
      >
        <MenuIcon />
      </button>

      <div
        className={cn("fixed inset-0 z-50 lg:hidden", open ? "visible" : "invisible")}
        aria-hidden={!open}
      >
        <div
          className={cn(
            "absolute inset-0 bg-navy/40 transition-opacity motion-reduce:transition-none",
            open ? "opacity-100" : "opacity-0",
          )}
          onClick={close}
        />
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className={cn(
            "absolute inset-y-0 left-0 flex w-[min(22rem,88vw)] flex-col bg-white shadow-xl transition-transform motion-reduce:transition-none",
            open ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-2">
            <p id={titleId} className="font-serif text-2xl font-semibold">
              Meni
            </p>
            <button
              type="button"
              aria-label="Zatvori meni"
              onClick={close}
              className="flex size-11 items-center justify-center"
            >
              <CloseIcon />
            </button>
          </div>
          <nav aria-label="Glavna navigacija" className="flex-1 overflow-y-auto px-2 py-2">
            <ul>
              {items.map((item) => {
                const isExpanded = expanded === item.href;
                const subId = `${panelId}-${item.href.replace(/\W/g, "")}`;
                return (
                  <li key={item.href} className="border-b border-line last:border-b-0">
                    <div className="flex items-center">
                      <Link
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className={cn(
                          "flex min-h-12 flex-1 items-center px-2 text-sm font-semibold tracking-wider uppercase",
                          item.tone === "sale" && "text-sale",
                        )}
                      >
                        {item.label}
                      </Link>
                      {item.children.length > 0 && (
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          aria-controls={subId}
                          aria-label={`Podkategorije: ${item.label}`}
                          onClick={() => setExpanded(isExpanded ? null : item.href)}
                          className="flex size-12 items-center justify-center"
                        >
                          <ChevronDownIcon
                            className={cn("transition-transform", isExpanded && "rotate-180")}
                          />
                        </button>
                      )}
                    </div>
                    {item.children.length > 0 && (
                      <ul id={subId} hidden={!isExpanded} className="pb-2 pl-4">
                        {item.children.map((child) => (
                          <li key={child.href}>
                            <Link
                              href={child.href}
                              onClick={() => setOpen(false)}
                              className="flex min-h-11 items-center px-2 text-sm text-muted hover:text-navy"
                            >
                              {child.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="border-t border-line px-4 py-3 text-sm">
            <Link
              href="/pretraga"
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center"
            >
              Pretraga
            </Link>
            <Link
              href="/moj-nalog"
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center"
            >
              Moj nalog
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
