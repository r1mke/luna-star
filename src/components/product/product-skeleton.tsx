import { Skeleton } from "@/components/ui";

/** Mirrors the product page layout (breadcrumb, gallery, buy column, related grid). */
export function ProductPageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Učitavanje proizvoda">
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>
      <div className="mx-auto flex max-w-7xl flex-wrap items-start gap-8 px-4 pt-4 pb-16 sm:px-6 lg:gap-12">
        <div className="flex min-w-0 flex-[1_1_520px] gap-3.5">
          <div className="hidden w-[84px] flex-none flex-col gap-3 lg:flex">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="aspect-[4/5] w-full" />
            ))}
          </div>
          <Skeleton className="aspect-[4/5] flex-1" />
        </div>
        <div className="flex min-w-0 flex-[1_1_400px] flex-col gap-[22px]">
          <div>
            <Skeleton className="h-6 w-44" />
            <Skeleton className="mt-3.5 h-11 w-4/5" />
            <Skeleton className="mt-2 h-4 w-32" />
          </div>
          <Skeleton className="h-8 w-48" />
          <div className="flex gap-3">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="size-[34px] rounded-full" />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-12 w-14" />
            ))}
          </div>
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
      <RelatedSkeleton />
    </div>
  );
}

export function RelatedSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-18 sm:px-6" aria-hidden="true">
      <Skeleton className="mb-6 h-9 w-64" />
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4 lg:gap-6">
        {Array.from({ length: 4 }, (_, i) => (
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
