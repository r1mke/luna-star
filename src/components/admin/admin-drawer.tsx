"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { CloseIcon, MenuIcon } from "@/components/shop/icons";
import { useFocusTrap } from "@/components/shop/use-focus-trap";
import { cn } from "@/components/ui";

import { AdminNav } from "./admin-nav";
import type { AdminNavItem } from "./nav";

/** Phone/tablet navigation: menu button + slide-in panel. Esc, backdrop and links close it. */
export function AdminDrawer({
  items,
  footer,
}: {
  items: readonly AdminNavItem[];
  footer: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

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
        aria-label="Otvori meni"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(true)}
        className="flex size-11 items-center justify-center text-white focus-visible:outline-white"
      >
        <MenuIcon />
      </button>
      <div
        className={cn("fixed inset-0 z-50 lg:hidden", open ? "visible" : "invisible")}
        aria-hidden={!open}
      >
        <div
          className={cn(
            "absolute inset-0 bg-navy/60 transition-opacity motion-reduce:transition-none",
            open ? "opacity-100" : "opacity-0",
          )}
          onClick={close}
        />
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-modal="true"
          aria-label="Meni"
          className={cn(
            "absolute inset-y-0 left-0 flex w-[min(18rem,88vw)] flex-col bg-navy text-white shadow-xl transition-transform motion-reduce:transition-none",
            open ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex justify-end px-2 pt-2">
            <button
              type="button"
              aria-label="Zatvori meni"
              onClick={close}
              className="flex size-11 items-center justify-center focus-visible:outline-white"
            >
              <CloseIcon />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-3 py-2">
            <AdminNav items={items} onNavigate={() => setOpen(false)} />
          </div>
          <div className="border-t border-white/20 px-3 py-3">{footer}</div>
        </div>
      </div>
    </>
  );
}
