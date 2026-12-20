"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { cn } from "@/components/ui";

import { CloseIcon, FilterIcon } from "./icons";
import { useFocusTrap } from "./use-focus-trap";

/** Phone/tablet: "Filteri" button opening a bottom sheet with the filter controls. */
export function FilterSheet({
  activeCount,
  total,
  children,
}: {
  activeCount: number;
  total: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const sheetId = useId();
  const titleId = useId();

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };
  useFocusTrap(sheetRef, open, close);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={sheetId}
        onClick={() => setOpen(true)}
        className="flex h-12 w-full items-center justify-center gap-2 border border-navy bg-white text-sm font-semibold text-navy"
      >
        <FilterIcon />
        Filteri{activeCount > 0 ? ` (${activeCount})` : ""}
      </button>

      <div className={cn("fixed inset-0 z-50", open ? "visible" : "invisible")} aria-hidden={!open}>
        <div
          className={cn(
            "absolute inset-0 bg-navy/40 transition-opacity motion-reduce:transition-none",
            open ? "opacity-100" : "opacity-0",
          )}
          onClick={close}
        />
        <div
          ref={sheetRef}
          id={sheetId}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className={cn(
            "absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col rounded-t-lg bg-white transition-transform motion-reduce:transition-none",
            open ? "translate-y-0" : "translate-y-full",
          )}
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-2">
            <p id={titleId} className="font-serif text-2xl font-semibold">
              Filteri
            </p>
            <button
              type="button"
              aria-label="Zatvori filtere"
              onClick={close}
              className="flex size-11 items-center justify-center"
            >
              <CloseIcon />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-5">{children}</div>
          <div className="border-t border-line p-4">
            <button
              type="button"
              onClick={close}
              className="h-12 w-full bg-navy text-sm font-semibold text-white"
            >
              Prikaži artikle ({total})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
