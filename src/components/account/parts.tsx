import Link from "next/link";
import type { ReactNode } from "react";

import { ButtonLink, Skeleton, StarIcon, cn } from "@/components/ui";
import { paginationWindow } from "@/domain/listing-filters";
import {
  EXCHANGE_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  type ExchangeStatus,
  type OrderStatus,
} from "@/domain/types";
import { formatDateTime } from "@/shared/format-date";

/** Shared presentational parts of the customer account pages. */

export function PageTitle({ children, intro }: { children: ReactNode; intro?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="font-serif text-4xl font-semibold sm:text-5xl">{children}</h1>
      {intro && <p className="mt-2 text-muted">{intro}</p>}
    </header>
  );
}

export function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="font-serif text-2xl font-semibold">
      {children}
    </h2>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="mb-2 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
    >
      ← {children}
    </Link>
  );
}

const NEGATIVE: readonly string[] = ["CANCELLED", "REFUSED", "REJECTED", "EXPIRED"];
const DONE: readonly string[] = ["DELIVERED", "COMPLETED", "REFUNDED"];

function StatusPill({ status, label }: { status: string; label: string }) {
  return (
    <span
      data-testid="status"
      className={cn(
        "inline-flex items-center px-2.5 py-1 text-xs font-bold whitespace-nowrap",
        NEGATIVE.includes(status)
          ? "bg-[#FBEFEE] text-sale"
          : DONE.includes(status)
            ? "bg-navy text-white"
            : "bg-cream text-navy",
      )}
    >
      {label}
    </span>
  );
}

export const OrderStatusPill = ({ status }: { status: OrderStatus }) => (
  <StatusPill status={status} label={ORDER_STATUS_LABELS[status]} />
);
export const ExchangeStatusPill = ({ status }: { status: ExchangeStatus }) => (
  <StatusPill status={status} label={EXCHANGE_STATUS_LABELS[status]} />
);

/** Status history, oldest first; the last entry is the current status. */
export function Timeline({ events }: { events: { id: string; label: string; at: Date }[] }) {
  return (
    <ol className="mt-4" data-testid="timeline">
      {events.map((e, i) => {
        const current = i === events.length - 1;
        return (
          <li
            key={e.id}
            aria-current={current ? "step" : undefined}
            className="relative flex gap-3 pb-5 last:pb-0"
          >
            {!current && (
              <span
                aria-hidden="true"
                className="absolute top-5 bottom-0 left-2 w-px bg-[#D9D3C9]"
              />
            )}
            <StarIcon
              size={17}
              className={cn("mt-1 flex-none", current ? "text-gold" : "text-[#D9D3C9]")}
            />
            <span>
              <span className={cn("block", current ? "font-bold" : "font-medium")}>{e.label}</span>
              <time dateTime={e.at.toISOString()} className="text-sm text-muted">
                {formatDateTime(e.at)}
              </time>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function TrackingInfo({
  tracking,
}: {
  tracking: { courierName: string; number: string; url: string | null };
}) {
  return (
    <div className="mt-3">
      <p>
        {tracking.courierName}, broj pošiljke:{" "}
        <strong className="break-all">{tracking.number}</strong>
      </p>
      {tracking.url && (
        <ButtonLink
          href={tracking.url}
          target="_blank"
          rel="noopener noreferrer"
          variant="outline"
          className="mt-3"
        >
          Prati pošiljku
        </ButtonLink>
      )}
    </div>
  );
}

export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 bg-cream p-6">
      <p>{children}</p>
      {action}
    </div>
  );
}

export function Notice({
  tone = "info",
  children,
}: {
  tone?: "info" | "error";
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "border-l-4 px-4 py-3 leading-relaxed",
        tone === "error" ? "border-sale bg-[#FBEFEE] text-sale" : "border-gold bg-cream text-navy",
      )}
    >
      {children}
    </div>
  );
}

const cell = "flex h-11 min-w-11 items-center justify-center px-3 text-sm font-semibold";

/** `?stranica=` links for account lists. */
export function AccountPagination({
  basePath,
  page,
  pageCount,
}: {
  basePath: string;
  page: number;
  pageCount: number;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Stranice" className="mt-8 flex flex-wrap gap-2">
      {paginationWindow(page, pageCount).map((n, i) =>
        n === null ? (
          <span key={`gap-${i}`} className={cn(cell, "text-muted")} aria-hidden="true">
            …
          </span>
        ) : (
          <Link
            key={n}
            href={n === 1 ? basePath : `${basePath}?stranica=${n}`}
            aria-current={n === page ? "page" : undefined}
            className={cn(cell, n === page ? "bg-navy text-white" : "border border-[#D9D3C9]")}
          >
            <span className="sr-only">Stranica </span>
            {n}
          </Link>
        ),
      )}
    </nav>
  );
}

/** 1-based page from `?stranica=`; anything invalid is page 1 (too large is clamped by the query). */
export function pageParam(value: string | string[] | undefined): number {
  const n = typeof value === "string" && /^\d{1,6}$/.test(value) ? Number(value) : 1;
  return Math.max(1, n);
}

// --- Skeletons (same layout as the pages) -----------------------------------

const Title = ({ back }: { back?: boolean }) => (
  <>
    {back && <Skeleton className="mb-4 h-5 w-32" />}
    <Skeleton className="mb-6 h-10 w-64 max-w-full sm:h-12" />
  </>
);

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div aria-busy="true">
      <Title />
      <div className="space-y-3">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div aria-busy="true">
      <Title back />
      <div className="grid gap-8 md:grid-cols-[1fr_260px]">
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  );
}

export function FormSkeleton({ fields = 4, back }: { fields?: number; back?: boolean }) {
  return (
    <div aria-busy="true">
      <Title back={back} />
      <div className="max-w-xl space-y-5">
        {Array.from({ length: fields }, (_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-11 w-full" />
          </div>
        ))}
        <Skeleton className="h-11 w-40" />
      </div>
    </div>
  );
}

export function CardGridSkeleton() {
  return (
    <div aria-busy="true">
      <Title />
      <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:gap-6">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="aspect-[4/5] w-full" />
        ))}
      </div>
    </div>
  );
}
