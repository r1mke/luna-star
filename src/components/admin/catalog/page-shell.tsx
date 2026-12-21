import Link from "next/link";
import type { ReactNode } from "react";

import { Skeleton, cn } from "@/components/ui";

import { NoticeProvider } from "./notice";

/** Outer spacing inside the admin shell; the bottom leaves room for the notice. */
/** The admin shell already sets the width and outer padding; the bottom leaves room for notices. */
const container = "w-full pb-24";

export function PageShell({
  title,
  back,
  actions,
  children,
}: {
  title: string;
  back?: { href: string; label: string };
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <NoticeProvider>
      <div className={container}>
        {back && (
          <Link
            href={back.href}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-muted hover:text-navy"
          >
            <span aria-hidden="true">←&nbsp;</span> {back.label}
          </Link>
        )}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="min-w-0 font-serif text-3xl font-semibold break-words sm:text-4xl">
            {title}
          </h1>
          {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
        </div>
        {children}
      </div>
    </NoticeProvider>
  );
}

export function Card({
  title,
  actions,
  className,
  children,
}: {
  title?: string;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={cn("rounded-sm border border-line bg-white p-4 sm:p-6", className)}
    >
      {title && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl font-semibold">{title}</h2>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-sm border border-dashed border-line bg-white px-6 py-12 text-center text-muted">
      {children}
    </p>
  );
}

export type Tone = "good" | "wait" | "off" | "bad";
const tones: Record<Tone, string> = {
  good: "bg-[#E3F0E6] text-[#1F5B33]",
  wait: "bg-[#FBF1DA] text-[#6B4E12]",
  off: "bg-[#EDEBE7] text-[#4A5060]",
  bad: "bg-[#FBEFEE] text-sale",
};

export function StatusPill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-sm px-2 py-1 text-xs font-bold whitespace-nowrap",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

/** Persistent warning inside a page (not the result of an action). */
export function Callout({ children, role }: { children: ReactNode; role?: "status" }) {
  return (
    <div
      role={role}
      className="border-l-4 border-sale bg-[#FBEFEE] px-4 py-3 text-[15px] leading-relaxed text-navy"
    >
      {children}
    </div>
  );
}

export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className={container} aria-busy="true" aria-label="Učitavanje">
      <div className="mb-6 flex justify-between gap-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-11 w-36" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    </div>
  );
}

export function FormSkeleton() {
  return (
    <div className={container} aria-busy="true" aria-label="Učitavanje">
      <Skeleton className="mb-3 h-6 w-32" />
      <Skeleton className="mb-6 h-10 w-64" />
      <div className="space-y-5 rounded-sm border border-line bg-white p-6">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i}>
            <Skeleton className="mb-2 h-4 w-28" />
            <Skeleton className="h-11 w-full" />
          </div>
        ))}
        <Skeleton className="h-11 w-36" />
      </div>
    </div>
  );
}
