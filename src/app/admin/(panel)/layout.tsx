import { Suspense, type ReactNode } from "react";

import { AdminShell, AdminShellSkeleton } from "@/components/admin/admin-shell";
import { requireAdmin } from "@/server/auth/guards";

/**
 * Guarded admin area: anonymous users and customers are redirected to
 * /admin/prijava. This is a first line only — every admin page, server
 * action and route handler must call requireAdmin() itself
 * (src/server/auth/README.md).
 */
export default function AdminPanelLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AdminShellSkeleton />}>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}

async function AdminGate({ children }: { children: ReactNode }) {
  const user = await requireAdmin();
  return <AdminShell user={user}>{children}</AdminShell>;
}
