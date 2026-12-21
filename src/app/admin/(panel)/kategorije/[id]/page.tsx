import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CategoryForm } from "@/components/admin/catalog/category-form";
import { PageShell } from "@/components/admin/catalog/page-shell";
import { env } from "@/env";
import { getAdminCategory } from "@/server/admin/categories";
import { getProductFormOptions } from "@/server/admin/products-queries";
import { requireAdmin } from "@/server/auth/guards";

export const metadata: Metadata = { title: "Kategorija" };

export default async function CategoryPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [category, options] = await Promise.all([getAdminCategory(id), getProductFormOptions()]);
  if (!category) notFound();
  return (
    <PageShell title={category.name} back={{ href: "/admin/kategorije", label: "Kategorije" }}>
      <CategoryForm
        key={category.id}
        categoryId={category.id}
        initial={{
          name: category.name,
          slug: category.slug,
          parentId: category.parentId ?? "",
          description: category.description ?? "",
          seoTitle: category.seoTitle ?? "",
          seoDescription: category.seoDescription ?? "",
          imageUrl: category.imageUrl ?? "",
          isVisible: category.isVisible,
          exchangeable: category.exchangeable,
          sizeSystemId: category.sizeSystemId ?? "",
        }}
        {...options}
        siteUrl={env.NEXT_PUBLIC_SITE_URL}
      />
    </PageShell>
  );
}
