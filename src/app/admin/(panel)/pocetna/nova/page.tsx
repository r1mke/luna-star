import type { Metadata } from "next";

import { PageShell } from "@/components/admin/catalog/page-shell";
import { SectionForm } from "@/components/admin/catalog/section-form";
import { ButtonLink } from "@/components/ui";
import { getSectionFormOptions } from "@/server/admin/homepage";
import { requireAdmin } from "@/server/auth/guards";
import {
  EMPTY_SECTION_CONFIG,
  SECTION_TYPES,
  SECTION_TYPE_LABELS,
} from "@/shared/schemas/homepage-admin";

export const metadata: Metadata = { title: "Nova sekcija" };

export default async function NewSectionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const { tip } = await searchParams;
  const type = SECTION_TYPES.find((t) => t === tip);

  if (!type) {
    return (
      <PageShell title="Nova sekcija" back={{ href: "/admin/pocetna", label: "Početna stranica" }}>
        <p className="mb-4 text-[15px] text-muted">Odaberite vrstu sekcije:</p>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SECTION_TYPES.map((t) => (
            <li key={t}>
              <ButtonLink
                href={`/admin/pocetna/nova?tip=${t}`}
                variant="outline"
                size="lg"
                className="w-full"
              >
                {SECTION_TYPE_LABELS[t]}
              </ButtonLink>
            </li>
          ))}
        </ul>
      </PageShell>
    );
  }

  const options = await getSectionFormOptions();
  return (
    <PageShell
      title={`Nova sekcija: ${SECTION_TYPE_LABELS[type]}`}
      back={{ href: "/admin/pocetna/nova", label: "Vrste sekcija" }}
    >
      <SectionForm
        key={type}
        initial={{
          type,
          title: "",
          enabled: true,
          startsAt: "",
          endsAt: "",
          discountId: "",
          config: EMPTY_SECTION_CONFIG[type],
        }}
        {...options}
      />
    </PageShell>
  );
}
