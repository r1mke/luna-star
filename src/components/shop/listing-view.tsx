import Link from "next/link";
import type { ReactNode } from "react";

import { cn, Skeleton } from "@/components/ui";
import type { ListProductsResult } from "@/server/catalog/listing";
import { formatKM } from "@/shared/format";
import {
  CATALOG_SORTS,
  hasListingFilters,
  listingHref,
  type ListingQuery,
  type ListingSort,
} from "@/shared/schemas/listing";

import { FilterSheet } from "./filter-sheet";
import { ListingFilters } from "./listing-filters";
import { Pagination } from "./pagination";
import { articlesWord } from "./plural";
import { ProductGrid, ProductGridSkeleton } from "./product-grid";
import { SortSelect } from "./sort-select";

export type Crumb = { label: string; href?: string };

const container = "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8";

/** Breadcrumb, H1, intro text and optional subcategory chips. */
export function ListingHeader({
  crumbs,
  title,
  description,
  subcategories,
}: {
  crumbs: Crumb[];
  title: string;
  description?: string | null;
  subcategories?: { label: string; href: string; active?: boolean }[];
}) {
  return (
    <div className={cn(container, "pt-6 lg:pt-8")}>
      <nav aria-label="Putanja" className="text-[13px] text-muted">
        <ol className="flex flex-wrap items-center gap-1">
          {crumbs.map((crumb, i) => (
            <li key={`${crumb.label}-${i}`} className="flex items-center gap-1">
              {i > 0 && <span aria-hidden="true">/</span>}
              {crumb.href ? (
                <Link
                  href={crumb.href}
                  className="inline-flex min-h-11 items-center hover:text-navy"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span aria-current="page" className="text-navy">
                  {crumb.label}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <h1 className="mt-1 font-serif text-[40px] leading-tight font-medium lg:text-[52px]">
        {title}
      </h1>
      {description && (
        <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-[#3E4659]">{description}</p>
      )}
      {subcategories && subcategories.length > 0 && (
        <ul className="mt-5 flex flex-wrap gap-2.5">
          {subcategories.map((sub) => (
            <li key={sub.href}>
              <Link
                href={sub.href}
                aria-current={sub.active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center border px-4 text-[13px] font-semibold",
                  sub.active
                    ? "border-navy bg-navy text-white"
                    : "border-[#D9D3C9] hover:border-navy",
                )}
              >
                {sub.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ActiveFilters({
  basePath,
  query,
  colorNames,
  defaultSort,
}: {
  basePath: string;
  query: ListingQuery;
  colorNames: Record<string, string>;
  defaultSort?: ListingSort;
}) {
  if (!hasListingFilters(query)) return null;
  const chips: { label: string; href: string }[] = [];
  const without = (patch: Partial<ListingQuery>) =>
    listingHref(basePath, { ...query, ...patch, page: 1 }, defaultSort);
  for (const size of query.sizes)
    chips.push({
      label: `Veličina ${size}`,
      href: without({ sizes: query.sizes.filter((s) => s !== size) }),
    });
  for (const color of query.colors)
    chips.push({
      label: `Boja: ${colorNames[color] ?? color.replace(/-/g, " ")}`,
      href: without({ colors: query.colors.filter((c) => c !== color) }),
    });
  if (query.priceMin !== null || query.priceMax !== null) {
    const from = query.priceMin !== null ? `od ${formatKM(query.priceMin)}` : "";
    const to = query.priceMax !== null ? `do ${formatKM(query.priceMax)}` : "";
    chips.push({
      label: `Cijena ${[from, to].filter(Boolean).join(" ")}`,
      href: without({ priceMin: null, priceMax: null }),
    });
  }
  if (query.onSale) chips.push({ label: "Na akciji", href: without({ onSale: false }) });
  if (query.inStock) chips.push({ label: "Dostupno", href: without({ inStock: false }) });

  return (
    <div
      className="mb-5 flex flex-wrap items-center gap-2"
      aria-label="Aktivni filteri"
      role="group"
    >
      {chips.map((chip) => (
        <Link
          key={chip.label}
          href={chip.href}
          scroll={false}
          className="inline-flex min-h-11 items-center gap-2 bg-cream px-3 text-[13px] font-semibold hover:bg-line"
        >
          {chip.label}
          <span aria-hidden="true">×</span>
          <span className="sr-only">(ukloni filter)</span>
        </Link>
      ))}
      <Link
        href={listingHref(basePath, { sort: query.sort }, defaultSort)}
        scroll={false}
        className="inline-flex min-h-11 items-center px-2 text-[13px] font-semibold underline underline-offset-4"
      >
        Očisti sve
      </Link>
    </div>
  );
}

function countFilters(query: ListingQuery): number {
  return (
    query.sizes.length +
    query.colors.length +
    (query.priceMin !== null || query.priceMax !== null ? 1 : 0) +
    (query.onSale ? 1 : 0) +
    (query.inStock ? 1 : 0)
  );
}

/**
 * Filters (sidebar / bottom sheet), toolbar, active chips, grid and pagination.
 * `basePath` may carry the page's own parameters (`/pretraga?q=…`); `sorts`
 * and `defaultSort` are the sort options of the page.
 */
export function ListingBody({
  basePath,
  query,
  result,
  showSaleFilter = true,
  emptyMessage = "Trenutno nema artikala u ovoj kategoriji.",
  sorts = CATALOG_SORTS,
  defaultSort,
}: {
  basePath: string;
  query: ListingQuery;
  result: ListProductsResult;
  showSaleFilter?: boolean;
  emptyMessage?: string;
  sorts?: readonly ListingSort[];
  defaultSort?: ListingSort;
}) {
  const filters = (
    <ListingFilters
      basePath={basePath}
      query={query}
      facets={result.facets}
      showSaleFilter={showSaleFilter}
      defaultSort={defaultSort}
    />
  );
  return (
    <div className={cn(container, "flex flex-col gap-6 pt-8 pb-16 lg:flex-row lg:gap-10 lg:pb-20")}>
      <FilterSheet activeCount={countFilters(query)} total={result.total}>
        {filters}
      </FilterSheet>
      <aside aria-label="Filteri" className="hidden w-60 shrink-0 lg:block">
        {filters}
      </aside>
      <section aria-labelledby="listing-items" className="min-w-0 flex-1">
        {/* Keeps the heading levels in order: page title → list → product cards. */}
        <h2 id="listing-items" className="sr-only">
          Artikli
        </h2>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-muted" role="status" data-testid="result-count">
            {result.total} {articlesWord(result.total)}
          </p>
          <SortSelect basePath={basePath} query={query} sorts={sorts} defaultSort={defaultSort} />
        </div>
        <ActiveFilters
          basePath={basePath}
          query={query}
          colorNames={Object.fromEntries(result.facets.colors.map((c) => [c.slug, c.name]))}
          defaultSort={defaultSort}
        />
        {result.items.length > 0 ? (
          <ProductGrid products={result.items} layout="sidebar" eager={4} />
        ) : (
          <EmptyResults
            message={hasListingFilters(query) ? "Nema artikala za odabrane filtere." : emptyMessage}
            action={
              hasListingFilters(query) ? (
                <Link
                  href={listingHref(basePath, {}, defaultSort)}
                  className="mt-4 inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
                >
                  Očisti filtere
                </Link>
              ) : (
                <Link
                  href="/"
                  className="mt-4 inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
                >
                  Nazad na početnu
                </Link>
              )
            }
          />
        )}
        <Pagination
          basePath={basePath}
          query={query}
          page={result.page}
          pageCount={result.pageCount}
          defaultSort={defaultSort}
        />
      </section>
    </div>
  );
}

function EmptyResults({ message, action }: { message: string; action: ReactNode }) {
  return (
    <div className="bg-cream px-6 py-16 text-center">
      <p className="font-serif text-2xl font-medium">{message}</p>
      {action}
    </div>
  );
}

/** Skeleton matching ListingBody alone (sidebar, toolbar, grid). */
export function ListingBodySkeleton() {
  return (
    <div className={cn(container, "flex flex-col gap-6 pt-8 pb-16 lg:flex-row lg:gap-10")}>
      <Skeleton className="h-12 w-full lg:hidden" />
      <div className="hidden w-60 shrink-0 flex-col gap-7 lg:flex">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-5 flex items-center justify-between">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-11 w-52" />
        </div>
        <ProductGridSkeleton count={8} layout="sidebar" />
      </div>
    </div>
  );
}

/** Skeleton matching ListingHeader + ListingBody. */
export function ListingSkeleton({ withChips = false }: { withChips?: boolean }) {
  return (
    <div aria-busy="true" aria-label="Učitavanje">
      <div className={cn(container, "pt-6 lg:pt-8")}>
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-4 h-11 w-64 lg:h-14" />
        <Skeleton className="mt-3 h-4 w-full max-w-2xl" />
        {withChips && (
          <div className="mt-5 flex gap-2.5">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-11 w-24" />
            ))}
          </div>
        )}
      </div>
      <ListingBodySkeleton />
    </div>
  );
}
