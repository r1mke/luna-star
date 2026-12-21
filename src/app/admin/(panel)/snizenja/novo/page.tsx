import type { Metadata } from "next";

import { DiscountForm } from "@/components/admin/catalog/discount-form";
import { PageShell } from "@/components/admin/catalog/page-shell";
import { getProductFormOptions } from "@/server/admin/products-queries";
import { requireAdmin } from "@/server/auth/guards";

export const metadata: Metadata = { title: "Novo sniženje" };

export default async function NewDiscountPage() {
  await requireAdmin();
  const { categories } = await getProductFormOptions();
  return (
    <PageShell title="Novo sniženje" back={{ href: "/admin/snizenja", label: "Sniženja" }}>
      <DiscountForm categories={categories} />
    </PageShell>
  );
}
