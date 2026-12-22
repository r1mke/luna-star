"use client";

import { useRouter } from "next/navigation";
import { useId, useOptimistic, useState, useTransition, type FormEvent } from "react";

import { cn } from "@/components/ui";
import type { ListingFacets } from "@/server/catalog/listing";
import { listingHref, type ListingQuery, type ListingSort } from "@/shared/listing-query";

const groupTitle = "mb-3 text-[13px] font-bold tracking-[0.1em] uppercase";

/**
 * Filter controls (sizes, colors, price, sale, in stock). Every change
 * navigates to the new URL (page reset to 1); the server re-renders the list.
 */
export function ListingFilters({
  basePath,
  query: serverQuery,
  facets,
  showSaleFilter = true,
  defaultSort,
}: {
  basePath: string;
  query: ListingQuery;
  facets: ListingFacets;
  showSaleFilter?: boolean;
  defaultSort?: ListingSort;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const id = useId();
  // Controls reflect a change immediately, before the server re-renders the list.
  const [query, setQuery] = useOptimistic(serverQuery);

  const go = (patch: Partial<ListingQuery>) => {
    startTransition(() => {
      setQuery({ ...query, ...patch, page: 1 });
      router.push(listingHref(basePath, { ...query, ...patch, page: 1 }, defaultSort), {
        scroll: false,
      });
    });
  };
  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  // Keep selected values visible even when the current facets lack them.
  const sizes = [
    ...facets.sizes,
    ...query.sizes
      .filter((s) => !facets.sizes.some((f) => f.label === s))
      .map((label) => ({ label, count: 0 })),
  ];

  return (
    <div className={cn("flex flex-col gap-7", pending && "opacity-70")} aria-busy={pending}>
      {sizes.length > 0 && (
        <fieldset>
          <legend className={groupTitle}>Veličina</legend>
          <div className="flex flex-wrap gap-2">
            {sizes.map((size) => {
              const on = query.sizes.includes(size.label);
              return (
                <button
                  key={size.label}
                  type="button"
                  aria-pressed={on}
                  aria-label={`Veličina ${size.label}`}
                  onClick={() => go({ sizes: toggle(query.sizes, size.label) })}
                  className={cn(
                    "h-11 min-w-12 border px-3 text-sm font-semibold transition-colors",
                    on
                      ? "border-navy bg-navy text-white"
                      : "border-[#D9D3C9] bg-white text-navy hover:border-navy",
                  )}
                >
                  {size.label}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {facets.colors.length > 0 && (
        <fieldset>
          <legend className={groupTitle}>Boja</legend>
          <div className="flex flex-wrap gap-1">
            {facets.colors.map((color) => {
              const on = query.colors.includes(color.slug);
              return (
                <button
                  key={color.slug}
                  type="button"
                  aria-pressed={on}
                  aria-label={color.name}
                  title={color.name}
                  onClick={() => go({ colors: toggle(query.colors, color.slug) })}
                  className="flex size-11 items-center justify-center"
                >
                  <span
                    className={cn(
                      "size-[30px] rounded-full border-2 border-white outline",
                      on ? "outline-2 outline-navy" : "outline-1 outline-[#B9B2A6]",
                    )}
                    style={{ backgroundColor: color.hex }}
                  />
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <PriceFilter
        key={`${query.priceMin}-${query.priceMax}`}
        idPrefix={id}
        query={query}
        range={facets.price}
        onApply={(priceMin, priceMax) => go({ priceMin, priceMax })}
      />

      <div className="flex flex-col gap-1">
        {showSaleFilter && (
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={query.onSale}
              onChange={(e) => go({ onSale: e.target.checked })}
              className="size-[18px] accent-navy"
            />
            Samo artikli na akciji
          </label>
        )}
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={query.inStock}
            onChange={(e) => go({ inStock: e.target.checked })}
            className="size-[18px] accent-navy"
          />
          Samo dostupno
        </label>
      </div>
    </div>
  );
}

function PriceFilter({
  idPrefix,
  query,
  range,
  onApply,
}: {
  idPrefix: string;
  query: ListingQuery;
  range: ListingFacets["price"];
  onApply: (min: number | null, max: number | null) => void;
}) {
  const [min, setMin] = useState(query.priceMin === null ? "" : String(query.priceMin / 100));
  const [max, setMax] = useState(query.priceMax === null ? "" : String(query.priceMax / 100));

  const toFeninga = (value: string): number | null => {
    const n = Number(value.replace(",", "."));
    return value.trim() === "" || !Number.isFinite(n) || n < 0 ? null : Math.round(n) * 100;
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onApply(toFeninga(min), toFeninga(max));
  };

  const input =
    "h-11 w-full min-w-0 border border-[#D9D3C9] bg-white px-3 text-sm text-navy focus-visible:border-navy";
  return (
    <form onSubmit={submit}>
      <fieldset>
        <legend className={groupTitle}>Cijena (KM)</legend>
        <div className="flex items-center gap-2">
          <label htmlFor={`${idPrefix}-min`} className="sr-only">
            Cijena od (KM)
          </label>
          <input
            id={`${idPrefix}-min`}
            inputMode="numeric"
            placeholder={range ? String(Math.floor(range.min / 100)) : "od"}
            value={min}
            onChange={(e) => setMin(e.target.value)}
            className={input}
          />
          <span aria-hidden="true">–</span>
          <label htmlFor={`${idPrefix}-max`} className="sr-only">
            Cijena do (KM)
          </label>
          <input
            id={`${idPrefix}-max`}
            inputMode="numeric"
            placeholder={range ? String(Math.ceil(range.max / 100)) : "do"}
            value={max}
            onChange={(e) => setMax(e.target.value)}
            className={input}
          />
        </div>
        <button
          type="submit"
          className="mt-3 h-11 w-full border border-navy text-sm font-semibold hover:bg-cream"
        >
          Primijeni cijenu
        </button>
      </fieldset>
    </form>
  );
}
