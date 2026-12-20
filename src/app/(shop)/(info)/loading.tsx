import { Skeleton } from "@/components/ui";

/** Mirrors InfoPage: star, title, lead, paragraphs. */
export default function Loading() {
  return (
    <div
      className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:py-16"
      aria-busy="true"
      aria-label="Učitavanje"
    >
      <div className="border-b border-line pb-8">
        <Skeleton className="size-6" />
        <Skeleton className="mt-4 h-12 w-3/4" />
        <Skeleton className="mt-4 h-6 w-full" />
      </div>
      <Skeleton className="mt-10 h-8 w-1/2" />
      <Skeleton className="mt-4 h-24 w-full" />
      <Skeleton className="mt-10 h-8 w-1/3" />
      <Skeleton className="mt-4 h-24 w-full" />
    </div>
  );
}
