import type { Metadata } from "next";

import { CategoryForm } from "@/components/admin/catalog/category-form";
import { PageShell } from "@/components/admin/catalog/page-shell";
import { env } from "@/env";
import { getProductFormOptions } from "@/server/admin/products-queries";
import { requireAdmin } from "@/server/auth/guards";

export const metadata: Metadata = { title: "Nova kategorija" };

export default async function NewCategoryPage() {
  await requireAdmin();
  const options = await getProductFormOptions();
  return (
    <PageShell title="Nova kategorija" back={{ href: "/admin/kategorije", label: "Kategorije" }}>
      <CategoryForm {...options} siteUrl={env.NEXT_PUBLIC_SITE_URL} />
    </PageShell>
  );
}
