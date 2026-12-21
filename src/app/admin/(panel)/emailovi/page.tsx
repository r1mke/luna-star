import type { Metadata } from "next";

import { PageHeader, Panel, PanelLink, Pill } from "@/components/admin/ui";
import { listEmailTemplates, type EmailTemplateListItem } from "@/server/admin/email-templates";
import { requireAdmin } from "@/server/auth/guards";
import { loadEmailSettings } from "@/server/email/send-template";

export const metadata: Metadata = { title: "E-mail obavijesti" };

export default async function EmailTemplatesPage() {
  await requireAdmin({ role: "OWNER" });
  const [templates, { adminNotificationEmail }] = await Promise.all([
    listEmailTemplates(),
    loadEmailSettings(),
  ]);
  const of = (audience: EmailTemplateListItem["audience"]) =>
    templates.filter((t) => t.audience === audience);

  return (
    <>
      <PageHeader title="E-mail obavijesti" />
      <div className="flex max-w-4xl flex-col gap-6">
        <Panel
          title="Osoblju"
          action={<PanelLink href="/admin/postavke">Promijeni adresu</PanelLink>}
        >
          <p className="mb-3 text-sm break-words text-muted">
            {adminNotificationEmail
              ? `Šalju se na ${adminNotificationEmail}.`
              : "Adresa za obavijesti nije upisana, pa se ove obavijesti ne šalju."}
          </p>
          <TemplateList label="Obavijesti osoblju" templates={of("admin")} />
        </Panel>
        <Panel title="Kupcima">
          <TemplateList label="Obavijesti kupcima" templates={of("customer")} />
        </Panel>
      </div>
    </>
  );
}

/** Rows wrap instead of scrolling sideways, so the status is always visible on a phone. */
function TemplateList({ label, templates }: { label: string; templates: EmailTemplateListItem[] }) {
  return (
    <ul aria-label={label}>
      {templates.map((t) => (
        <li
          key={t.key}
          className="flex flex-wrap items-center justify-between gap-x-4 border-b border-line py-1 last:border-b-0"
        >
          <PanelLink href={`/admin/emailovi/${t.key}`}>{t.name}</PanelLink>
          <span className="flex flex-wrap gap-2">
            {t.customized && <Pill tone="active">Izmijenjen tekst</Pill>}
            <Pill tone={t.enabled ? "done" : "quiet"}>
              {t.alwaysOn ? "Uvijek uključeno" : t.enabled ? "Uključeno" : "Isključeno"}
            </Pill>
          </span>
        </li>
      ))}
    </ul>
  );
}
