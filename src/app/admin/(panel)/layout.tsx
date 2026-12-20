import { Suspense, type ReactNode } from "react";

import { Skeleton } from "@/components/ui";
import { requireAdmin } from "@/server/auth/guards";

/**
 * Guarded admin area: anonymous users and customers are redirected to
 * /admin/prijava. This is a first line only — every admin page, server
 * action and route handler must call requireAdmin() itself
 * (src/server/auth/README.md).
 */
export default function AdminPanelLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}

async function AdminGate({ children }: { children: ReactNode }) {
  await requireAdmin();
  return children;
}

function PanelSkeleton() {
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center px-4 py-20" aria-busy="true">
      <Skeleton className="h-10 w-56" />
      <Skeleton className="mt-4 h-6 w-72" />
    </section>
  );
}
