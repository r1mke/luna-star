import { CheckoutSkeleton } from "@/components/checkout/checkout-form";
import { Skeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <Skeleton className="mb-6 h-10 w-48 sm:h-12" />
      <CheckoutSkeleton />
    </div>
  );
}
