import { Skeleton } from "@/components/ui";

/** Mirrors the confirmation layout: heading, items, totals, next steps. */
export function ConfirmationSkeleton() {
  return (
    <div aria-busy="true" aria-label="Učitavanje">
      <div className="flex flex-col items-center">
        <Skeleton className="size-8" />
        <Skeleton className="mt-4 h-12 w-72 max-w-full" />
        <Skeleton className="mt-4 h-6 w-64 max-w-full" />
      </div>
      <Skeleton className="mt-10 h-7 w-32" />
      <Skeleton className="mt-3 h-40 w-full" />
      <Skeleton className="mt-10 h-36 w-full" />
    </div>
  );
}
