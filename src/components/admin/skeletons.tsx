import { Skeleton } from "@/components/ui";

/** Loading states matching the admin list and detail layouts. */
export function ListSkeleton({ filters = true }: { filters?: boolean }) {
  return (
    <div aria-busy="true">
      <Skeleton className="mb-6 h-9 w-52" />
      {filters && <Skeleton className="mb-6 h-28 w-full" />}
      <div className="flex flex-col gap-3 rounded-sm border border-line bg-white p-5">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div aria-busy="true">
      <Skeleton className="mb-3 h-5 w-32" />
      <Skeleton className="mb-6 h-9 w-64" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-6">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
        <div className="flex flex-col gap-6">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    </div>
  );
}

export function StatsSkeleton() {
  return (
    <div aria-busy="true">
      <Skeleton className="mb-6 h-9 w-40" />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>
      <Skeleton className="h-80 w-full" />
    </div>
  );
}

export function FormSkeleton() {
  return (
    <div aria-busy="true" className="max-w-3xl">
      <Skeleton className="mb-6 h-9 w-40" />
      <Skeleton className="mb-6 h-64 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
