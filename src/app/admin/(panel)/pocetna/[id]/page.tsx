import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageShell } from "@/components/admin/catalog/page-shell";
import { periodInput } from "@/components/admin/catalog/period";
import { SectionForm } from "@/components/admin/catalog/section-form";
import { getAdminSection, getSectionFormOptions } from "@/server/admin/homepage";
import { getPickerProducts } from "@/server/admin/products-queries";
import { requireAdmin } from "@/server/auth/guards";
import { normalizeProductGridConfig } from "@/shared/schemas/homepage";
import { EMPTY_SECTION_CONFIG, SECTION_TYPE_LABELS } from "@/shared/schemas/homepage-admin";

export const metadata: Metadata = { title: "Sekcija početne" };

export default async function SectionPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [section, options] = await Promise.all([getAdminSection(id), getSectionFormOptions()]);
  if (!section) notFound();

  const raw = normalizeProductGridConfig(section.config);
  // A damaged config opens as an empty form instead of an error.
  const config =
    raw !== null && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : EMPTY_SECTION_CONFIG[section.type];
  const productIds = Array.isArray(config.productIds)
    ? config.productIds.filter((p) => typeof p === "string")
    : [];
  const products = await getPickerProducts(productIds, new Date());

  return (
    <PageShell
      title={section.title ?? SECTION_TYPE_LABELS[section.type]}
      back={{ href: "/admin/pocetna", label: "Početna stranica" }}
    >
      <SectionForm
        key={section.id}
        sectionId={section.id}
        initialProducts={products}
        initial={{
          type: section.type,
          title: section.title ?? "",
          enabled: section.enabled,
          startsAt: periodInput(section.startsAt),
          endsAt: periodInput(section.endsAt),
          discountId: section.discountId ?? "",
          // Deleted products would block saving, so they are dropped here.
          config:
            productIds.length > 0 ? { ...config, productIds: products.map((p) => p.id) } : config,
        }}
        {...options}
      />
    </PageShell>
  );
}
