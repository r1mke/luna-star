import { ConfirmationSkeleton } from "./skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:py-16">
      <ConfirmationSkeleton />
    </div>
  );
}
