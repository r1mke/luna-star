import { Skeleton } from "@/components/ui";

export default function AdminLoading() {
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center px-4 py-20" aria-busy="true">
      <Skeleton className="h-10 w-56" />
      <Skeleton className="mt-4 h-6 w-72" />
    </section>
  );
}
