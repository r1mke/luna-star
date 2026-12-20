import { Skeleton } from "@/components/ui";

/** Mirrors the search page: title, search box, result count and a product grid. */
export default function Loading() {
  return (
    <div
      className="mx-auto max-w-7xl px-4 pt-8 pb-18 sm:px-6"
      aria-busy="true"
      aria-label="Učitavanje rezultata"
    >
      <Skeleton className="h-11 w-48" />
      <Skeleton className="mt-6 h-12 w-full max-w-xl" />
      <Skeleton className="mt-6 mb-6 h-5 w-64" />
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4 lg:gap-6">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2.5">
            <Skeleton className="aspect-[4/5] w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
