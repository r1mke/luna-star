import { ListingBodySkeleton } from "@/components/shop/listing-view";
import { Skeleton } from "@/components/ui";

/** Mirrors the search page: title, search box, result count, then filters and a product grid. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Učitavanje rezultata">
      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <Skeleton className="h-11 w-48" />
        <Skeleton className="mt-6 h-12 w-full max-w-xl" />
        <Skeleton className="mt-6 h-5 w-64" />
      </div>
      <ListingBodySkeleton />
    </div>
  );
}
