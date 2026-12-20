import { Skeleton } from "@/components/ui";

/** Mirrors the hero layout of the home page while content streams in. */
export default function Loading() {
  return (
    <section className="bg-cream" aria-busy="true" aria-label="Učitavanje">
      <div className="mx-auto flex max-w-7xl flex-col items-start px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-32">
        <Skeleton className="size-7" />
        <Skeleton className="mt-6 h-14 w-full max-w-2xl sm:h-16 lg:h-20" />
        <Skeleton className="mt-6 h-6 w-full max-w-xl" />
        <Skeleton className="mt-10 h-12 w-56" />
      </div>
    </section>
  );
}
