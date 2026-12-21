import { Skeleton } from "@/components/ui";

export default function AdminPanelLoading() {
  return (
    <div aria-busy="true">
      <Skeleton className="h-10 w-56" />
      <Skeleton className="mt-6 h-64 w-full" />
    </div>
  );
}
