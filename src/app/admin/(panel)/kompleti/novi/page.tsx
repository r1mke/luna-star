import type { Metadata } from "next";

import { BundleForm } from "@/components/admin/catalog/bundle-form";
import { PageShell } from "@/components/admin/catalog/page-shell";
import { requireAdmin } from "@/server/auth/guards";

export const metadata: Metadata = { title: "Novi komplet" };

export default async function NewBundlePage() {
  await requireAdmin();
  return (
    <PageShell title="Novi komplet" back={{ href: "/admin/kompleti", label: "Kompleti" }}>
      <BundleForm />
    </PageShell>
  );
}
