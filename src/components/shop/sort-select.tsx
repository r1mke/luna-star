"use client";

import { useRouter } from "next/navigation";
import { useId, useTransition } from "react";

import {
  LISTING_SORTS,
  LISTING_SORT_LABELS,
  listingHref,
  type ListingQuery,
  type ListingSort,
} from "@/shared/schemas/listing";

export function SortSelect({ basePath, query }: { basePath: string; query: ListingQuery }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const id = useId();
  return (
    <div className="flex items-center gap-2 text-sm">
      <label htmlFor={id}>Sortiraj:</label>
      <select
        id={id}
        value={query.sort}
        aria-busy={pending}
        onChange={(e) =>
          startTransition(() =>
            router.push(
              listingHref(basePath, { ...query, sort: e.target.value as ListingSort, page: 1 }),
              { scroll: false },
            ),
          )
        }
        className="h-11 border border-[#D9D3C9] bg-white px-3 text-sm text-navy"
      >
        {LISTING_SORTS.map((sort) => (
          <option key={sort} value={sort}>
            {LISTING_SORT_LABELS[sort]}
          </option>
        ))}
      </select>
    </div>
  );
}
