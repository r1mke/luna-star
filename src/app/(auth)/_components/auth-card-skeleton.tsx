import { Skeleton } from "@/components/ui";

/** Loading state matching AuthCard + a form with `fields` inputs. */
export function AuthCardSkeleton({ fields = 2 }: { fields?: number }) {
  return (
    <div
      className="mx-auto w-full max-w-md px-4 py-10 sm:py-16"
      aria-busy="true"
      aria-label="Učitavanje"
    >
      <div className="border border-line bg-white p-6 sm:p-8">
        <Skeleton className="size-5" />
        <Skeleton className="mt-3 h-10 w-3/4" />
        <Skeleton className="mt-3 h-5 w-full" />
        <FormSkeleton fields={fields} />
      </div>
    </div>
  );
}

export function FormSkeleton({ fields = 2 }: { fields?: number }) {
  return (
    <div className="mt-6 flex flex-col gap-5">
      {Array.from({ length: fields }, (_, i) => (
        <div key={i}>
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-2 h-11 w-full" />
        </div>
      ))}
      <Skeleton className="h-12 w-full" />
    </div>
  );
}
