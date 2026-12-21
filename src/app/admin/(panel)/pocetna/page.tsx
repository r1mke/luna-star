import type { Metadata } from "next";

import { ActionButton, MoveButtons } from "@/components/admin/catalog/action-button";
import { EmptyState, PageShell, StatusPill } from "@/components/admin/catalog/page-shell";
import { formatPeriod } from "@/components/admin/catalog/period";
import { ButtonLink } from "@/components/ui";
import { DISCOUNT_PHASE_LABELS } from "@/domain/discount-admin";
import { listAdminSections, type AdminSection } from "@/server/admin/homepage";
import { requireAdmin } from "@/server/auth/guards";
import { SECTION_TYPE_LABELS } from "@/shared/schemas/homepage-admin";

import { deleteSectionAction, moveSectionAction, setSectionEnabledAction } from "./actions";

export const metadata: Metadata = { title: "Početna stranica" };

export default async function HomepageAdminPage() {
  await requireAdmin();
  const sections = await listAdminSections(new Date());
  return (
    <PageShell
      title="Početna stranica"
      actions={
        <>
          <ButtonLink href="/admin/pocetna/pregled" variant="outline">
            Pregled kao kupac
          </ButtonLink>
          <ButtonLink href="/admin/pocetna/nova">Nova sekcija</ButtonLink>
        </>
      }
    >
      {sections.length === 0 ? (
        <EmptyState>Početna je prazna. Dodajte prvu sekciju.</EmptyState>
      ) : (
        <ol className="divide-y divide-line rounded-sm border border-line bg-white">
          {sections.map((section, i) => (
            <SectionRow
              key={section.id}
              section={section}
              first={i === 0}
              last={i === sections.length - 1}
            />
          ))}
        </ol>
      )}
    </PageShell>
  );
}

function SectionRow({
  section,
  first,
  last,
}: {
  section: AdminSection;
  first: boolean;
  last: boolean;
}) {
  const type = SECTION_TYPE_LABELS[section.type];
  const name = section.title ?? type;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3 sm:p-4">
      <MoveButtons
        action={moveSectionAction}
        input={{ id: section.id }}
        name={name}
        first={first}
        last={last}
      />
      <div className="min-w-48 flex-1">
        <p className="font-semibold break-words">{name}</p>
        <p className="text-sm break-words text-muted">
          {section.title && type}
          {section.title && (section.startsAt || section.endsAt || section.discountLabel) && " · "}
          {(section.startsAt || section.endsAt) && formatPeriod(section.startsAt, section.endsAt)}
          {(section.startsAt || section.endsAt) && section.discountLabel && " · "}
          {section.discountLabel && `prati sniženje „${section.discountLabel}”`}
        </p>
      </div>
      <SectionState section={section} />
      <div className="flex flex-wrap">
        <ActionButton
          action={setSectionEnabledAction}
          input={{ id: section.id, enabled: !section.enabled }}
          label={`${section.enabled ? "Isključi" : "Uključi"} ${name}`}
          variant="ghost"
        >
          {section.enabled ? "Isključi" : "Uključi"}
        </ActionButton>
        <ButtonLink
          href={`/admin/pocetna/${section.id}`}
          variant="ghost"
          aria-label={`Uredi ${name}`}
        >
          Uredi
        </ButtonLink>
        <ActionButton
          action={deleteSectionAction}
          input={{ id: section.id }}
          confirm={`Obrisati sekciju „${name}”?`}
          label={`Obriši ${name}`}
          variant="ghost"
          className="text-sale!"
        >
          Obriši
        </ActionButton>
      </div>
    </li>
  );
}

function SectionState({ section }: { section: AdminSection }) {
  if (section.visible) return <StatusPill tone="good">Prikazuje se</StatusPill>;
  if (section.phase !== "ACTIVE") {
    return (
      <StatusPill tone={section.phase === "SCHEDULED" ? "wait" : "off"}>
        {DISCOUNT_PHASE_LABELS[section.phase]}
      </StatusPill>
    );
  }
  if (section.discountPhase && section.discountPhase !== "ACTIVE") {
    return <StatusPill tone="wait">Čeka sniženje</StatusPill>;
  }
  return <StatusPill tone="bad">Neispravni podaci</StatusPill>;
}
