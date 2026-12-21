import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/components/ui";
import { paginationWindow } from "@/domain/listing-filters";
import {
  EXCHANGE_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  type ExchangeStatus,
  type OrderStatus,
} from "@/domain/types";

/** Presentational building blocks shared by the admin pages (no client JS). */

export function PageHeader({
  title,
  back,
  badge,
  children,
}: {
  title: string;
  back?: { href: string; label: string };
  badge?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mb-6">
      {back && (
        <Link
          href={back.href}
          className="inline-flex min-h-11 items-center text-sm text-navy underline underline-offset-4"
        >
          ← {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-serif text-3xl font-semibold text-navy">{title}</h1>
          {badge}
        </div>
        {children && <div className="flex flex-wrap gap-2">{children}</div>}
      </div>
    </header>
  );
}

export function Panel({
  title,
  action,
  className,
  children,
}: {
  title: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={cn("min-w-0 rounded-sm border border-line bg-white p-4 sm:p-5", className)}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4">
        <h2 className="text-base font-bold text-navy">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function PanelLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center text-sm font-semibold text-navy underline underline-offset-4"
    >
      {children}
    </Link>
  );
}

export function Stat({
  label,
  value,
  hint,
  href,
}: {
  label: string;
  value: string;
  hint?: string;
  href?: string;
}) {
  const body = (
    <>
      <span className="block text-sm text-muted">{label}</span>
      <span className="mt-1 block text-2xl font-bold whitespace-nowrap text-navy">{value}</span>
      {hint && <span className="mt-1 block text-sm text-muted">{hint}</span>}
    </>
  );
  const box = "block rounded-sm border border-line bg-white p-4";
  return href ? (
    <Link href={href} className={cn(box, "hover:border-navy")}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

type Tone = "todo" | "active" | "done" | "bad" | "quiet";
const tones: Record<Tone, string> = {
  todo: "bg-navy text-white",
  active: "bg-cream text-navy ring-1 ring-gold ring-inset",
  done: "bg-[#E4EFE6] text-[#1F5130]",
  bad: "bg-[#FBEFEE] text-sale",
  quiet: "bg-line text-navy",
};

export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-bold whitespace-nowrap",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

const ORDER_TONES: Record<OrderStatus, Tone> = {
  NEW: "todo",
  CONFIRMED: "active",
  PACKED: "active",
  SHIPPED: "active",
  DELIVERED: "done",
  PARTIALLY_RETURNED: "quiet",
  RETURNED: "quiet",
  CANCELLED: "bad",
  REFUSED: "bad",
};
const EXCHANGE_TONES: Record<ExchangeStatus, Tone> = {
  PENDING: "todo",
  APPROVED: "active",
  REJECTED: "bad",
  EXPIRED: "bad",
  ITEM_RECEIVED: "active",
  NEW_SHIPMENT_SENT: "active",
  REFUNDED: "active",
  COMPLETED: "done",
};

export const OrderStatusPill = ({ status }: { status: OrderStatus }) => (
  <Pill tone={ORDER_TONES[status]}>{ORDER_STATUS_LABELS[status]}</Pill>
);
export const ExchangeStatusPill = ({ status }: { status: ExchangeStatus }) => (
  <Pill tone={EXCHANGE_TONES[status]}>{EXCHANGE_STATUS_LABELS[status]}</Pill>
);

/** Table that scrolls sideways on narrow screens; focusable so the keyboard can scroll it. */
export function DataTable({
  label,
  head,
  children,
}: {
  label: string;
  /** Column titles; `{ right: "…" }` aligns a numeric column. */
  head: readonly (string | { right: string })[];
  children: ReactNode;
}) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="relative overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-line">
            {head.map((column) => {
              const right = typeof column !== "string";
              const text = right ? column.right : column;
              return (
                <th
                  key={text}
                  scope="col"
                  className={cn(
                    "px-3 py-2 font-semibold whitespace-nowrap text-muted first:pl-0 last:pr-0",
                    right && "text-right",
                  )}
                >
                  {text}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export const Row = ({ className, ...props }: ComponentProps<"tr">) => (
  <tr className={cn("border-b border-line last:border-b-0", className)} {...props} />
);

export function Cell({
  right,
  nowrap,
  className,
  ...props
}: ComponentProps<"td"> & { right?: boolean; nowrap?: boolean }) {
  return (
    <td
      className={cn(
        "px-3 py-3 align-middle first:pl-0 last:pr-0",
        right && "text-right tabular-nums",
        (nowrap || right) && "whitespace-nowrap",
        className,
      )}
      {...props}
    />
  );
}

/** Main link of a table row (44 px tall). */
export function RowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center font-semibold whitespace-nowrap text-navy underline underline-offset-4"
    >
      {children}
    </Link>
  );
}

export function Facts({ items }: { items: readonly (readonly [string, ReactNode] | null)[] }) {
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2 text-sm">
      {items.map(
        (item) =>
          item && (
            <div key={item[0]} className="contents">
              <dt className="text-muted">{item[0]}</dt>
              <dd className="break-words text-navy">{item[1]}</dd>
            </div>
          ),
      )}
    </dl>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <p className="py-4 text-sm text-muted">{children}</p>
);

export function Pager({
  page,
  pageCount,
  href,
}: {
  page: number;
  pageCount: number;
  href: (page: number) => string;
}) {
  if (pageCount <= 1) return null;
  const cell =
    "flex h-11 min-w-11 items-center justify-center rounded-sm px-3 text-sm font-semibold";
  const link = cn(cell, "border border-line bg-white text-navy hover:border-navy");
  return (
    <nav aria-label="Stranice" className="mt-6 flex flex-wrap gap-2">
      {page > 1 && (
        <Link href={href(page - 1)} rel="prev" className={link}>
          ← Prethodna
        </Link>
      )}
      {paginationWindow(page, pageCount).map((n, i) =>
        n === null ? (
          <span key={`gap-${i}`} className={cell} aria-hidden="true">
            …
          </span>
        ) : n === page ? (
          <span key={n} aria-current="page" className={cn(cell, "bg-navy text-white")}>
            <span className="sr-only">Stranica </span>
            {n}
          </span>
        ) : (
          <Link key={n} href={href(n)} className={link}>
            <span className="sr-only">Stranica </span>
            {n}
          </Link>
        ),
      )}
      {page < pageCount && (
        <Link href={href(page + 1)} rel="next" className={link}>
          Sljedeća →
        </Link>
      )}
    </nav>
  );
}
