import Link from "next/link";

import { cn } from "@/components/ui";
import { paginationWindow } from "@/domain/listing-filters";
import { listingHref, type ListingQuery, type ListingSort } from "@/shared/listing-query";

const cell = "flex h-11 min-w-11 items-center justify-center px-3 text-sm font-semibold";

/** Page links keeping the current filters; prev/next carry rel="prev"/"next". */
export function Pagination({
  basePath,
  query,
  page,
  pageCount,
  defaultSort,
}: {
  basePath: string;
  query: ListingQuery;
  page: number;
  pageCount: number;
  defaultSort?: ListingSort;
}) {
  if (pageCount <= 1) return null;
  const href = (n: number) => listingHref(basePath, { ...query, page: n }, defaultSort);
  return (
    <nav aria-label="Stranice" className="mt-12 flex flex-wrap justify-center gap-2">
      {page > 1 && (
        <Link href={href(page - 1)} rel="prev" className={cn(cell, "border border-[#D9D3C9]")}>
          ← Prethodna
        </Link>
      )}
      {paginationWindow(page, pageCount).map((n, i) =>
        n === null ? (
          <span key={`gap-${i}`} className={cn(cell, "text-muted")} aria-hidden="true">
            …
          </span>
        ) : n === page ? (
          <span key={n} aria-current="page" className={cn(cell, "bg-navy text-white")}>
            <span className="sr-only">Stranica </span>
            {n}
          </span>
        ) : (
          <Link key={n} href={href(n)} className={cn(cell, "border border-[#D9D3C9]")}>
            <span className="sr-only">Stranica </span>
            {n}
          </Link>
        ),
      )}
      {page < pageCount && (
        <Link href={href(page + 1)} rel="next" className={cn(cell, "border border-[#D9D3C9]")}>
          Sljedeća →
        </Link>
      )}
    </nav>
  );
}
