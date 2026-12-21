import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DiscountForm } from "@/components/admin/catalog/discount-form";
import { PageShell } from "@/components/admin/catalog/page-shell";
import { periodInput } from "@/components/admin/catalog/period";
import { getAdminDiscount } from "@/server/admin/discounts";
import { getPickerProducts, getProductFormOptions } from "@/server/admin/products-queries";
import { requireAdmin } from "@/server/auth/guards";
import { kmInputValue } from "@/shared/money-input";

export const metadata: Metadata = { title: "Sniženje" };

export default async function DiscountPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [discount, { categories }] = await Promise.all([
    getAdminDiscount(id),
    getProductFormOptions(),
  ]);
  if (!discount) notFound();
  const products = await getPickerProducts(
    discount.products.map((p) => p.productId),
    new Date(),
  );
  return (
    <PageShell title={discount.label} back={{ href: "/admin/snizenja", label: "Sniženja" }}>
      <DiscountForm
        key={discount.id}
        discountId={discount.id}
        categories={categories}
        initialProducts={products}
        initial={{
          label: discount.label,
          kind: discount.kind,
          valueType: discount.valueType,
          value:
            discount.valueType === "PERCENT"
              ? String(discount.value)
              : kmInputValue(discount.value),
          scope: discount.scope,
          categoryIds: discount.categories.map((c) => c.categoryId),
          productIds: products.map((p) => p.id),
          startsAt: periodInput(discount.startsAt),
          endsAt: periodInput(discount.endsAt),
          weekdays: discount.weekdays,
          active: discount.active,
        }}
      />
    </PageShell>
  );
}
