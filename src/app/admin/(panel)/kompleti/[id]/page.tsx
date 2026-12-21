import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BundleForm } from "@/components/admin/catalog/bundle-form";
import { PageShell } from "@/components/admin/catalog/page-shell";
import { periodInput } from "@/components/admin/catalog/period";
import { getAdminBundle } from "@/server/admin/bundles";
import { getPickerProducts } from "@/server/admin/products-queries";
import { requireAdmin } from "@/server/auth/guards";
import { kmInputValue } from "@/shared/money-input";

export const metadata: Metadata = { title: "Komplet" };

export default async function BundlePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const bundle = await getAdminBundle(id);
  if (!bundle) notFound();
  const products = await getPickerProducts(
    bundle.items.map((i) => i.productId),
    new Date(),
  );
  return (
    <PageShell title={bundle.name} back={{ href: "/admin/kompleti", label: "Kompleti" }}>
      <BundleForm
        key={bundle.id}
        bundleId={bundle.id}
        initialProducts={products}
        initial={{
          name: bundle.name,
          slug: bundle.slug,
          description: bundle.description,
          price: kmInputValue(bundle.price),
          imageUrl: bundle.imageUrl ?? "",
          active: bundle.active,
          startsAt: periodInput(bundle.startsAt),
          endsAt: periodInput(bundle.endsAt),
          items: bundle.items,
        }}
      />
    </PageShell>
  );
}
