import type { Metadata } from "next";

import { HomepagePreviewView } from "@/components/admin/catalog/homepage-preview";
import { PageShell } from "@/components/admin/catalog/page-shell";
import { ButtonLink } from "@/components/ui";
import { previewHomepage } from "@/server/admin/homepage";
import { requireAdmin } from "@/server/auth/guards";

export const metadata: Metadata = { title: "Pregled početne" };

/** Saved homepage as a customer sees it; `?sve=1` also shows switched-off and scheduled sections. */
export default async function HomepagePreviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const includeHidden = (await searchParams).sve === "1";
  const preview = await previewHomepage({ includeHidden }, new Date());
  return (
    <PageShell
      title="Pregled početne"
      back={{ href: "/admin/pocetna", label: "Početna stranica" }}
      actions={
        <ButtonLink
          href={includeHidden ? "/admin/pocetna/pregled" : "/admin/pocetna/pregled?sve=1"}
          variant="outline"
        >
          {includeHidden ? "Samo ono što kupci vide" : "Prikaži i isključene sekcije"}
        </ButtonLink>
      }
    >
      <p className="mb-4 text-[15px] text-muted">
        {includeHidden
          ? "Prikazane su sve sekcije, i one isključene, zakazane ili istekle."
          : "Ovako kupci trenutno vide početnu stranicu."}
      </p>
      <HomepagePreviewView preview={preview} />
    </PageShell>
  );
}
