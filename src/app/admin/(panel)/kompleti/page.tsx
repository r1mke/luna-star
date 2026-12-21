import type { Metadata } from "next";

import { ActionButton } from "@/components/admin/catalog/action-button";
import { EmptyState, PageShell, StatusPill } from "@/components/admin/catalog/page-shell";
import { formatPeriod } from "@/components/admin/catalog/period";
import { PHASE_TONES } from "@/components/admin/catalog/tones";
import { ButtonLink } from "@/components/ui";
import { DISCOUNT_PHASE_LABELS } from "@/domain/discount-admin";
import { listAdminBundles } from "@/server/admin/bundles";
import { requireAdmin } from "@/server/auth/guards";
import { formatKM } from "@/shared/format";

import { deleteBundleAction, setBundleActiveAction } from "./actions";

export const metadata: Metadata = { title: "Kompleti" };

export default async function BundlesPage() {
  await requireAdmin();
  const bundles = await listAdminBundles(new Date());
  return (
    <PageShell
      title="Kompleti"
      actions={<ButtonLink href="/admin/kompleti/novi">Novi komplet</ButtonLink>}
    >
      {bundles.length === 0 ? (
        <EmptyState>Još nema kompleta.</EmptyState>
      ) : (
        <ul className="divide-y divide-line rounded-sm border border-line bg-white">
          {bundles.map((bundle) => (
            <li key={bundle.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
              <div className="min-w-56 flex-1">
                <p className="font-semibold break-words">{bundle.name}</p>
                <p className="mt-0.5 text-sm break-words text-muted">
                  {bundle.products.join(" + ")}
                </p>
                <p className="mt-1 text-[15px]">
                  {formatKM(bundle.price)}{" "}
                  <span className="text-muted">umjesto {formatKM(bundle.sum)}</span>
                </p>
                {(bundle.startsAt || bundle.endsAt) && (
                  <p className="text-sm text-muted">
                    {formatPeriod(bundle.startsAt, bundle.endsAt)}
                  </p>
                )}
                {bundle.saving <= 0 && (
                  <p className="text-sm font-semibold text-sale">
                    Cijena više nije niža od zbira, pa se komplet ne nudi.
                  </p>
                )}
                {!bundle.allPublished && (
                  <p className="text-sm font-semibold text-sale">
                    Ne prikazuje se: neki proizvod nije objavljen.
                  </p>
                )}
              </div>
              <StatusPill tone={PHASE_TONES[bundle.phase]}>
                {DISCOUNT_PHASE_LABELS[bundle.phase]}
              </StatusPill>
              <div className="flex flex-wrap">
                <ActionButton
                  action={setBundleActiveAction}
                  input={{ id: bundle.id, active: !bundle.active }}
                  label={`${bundle.active ? "Isključi" : "Uključi"} ${bundle.name}`}
                  variant="ghost"
                >
                  {bundle.active ? "Isključi" : "Uključi"}
                </ActionButton>
                <ButtonLink
                  href={`/admin/kompleti/${bundle.id}`}
                  variant="ghost"
                  aria-label={`Uredi ${bundle.name}`}
                >
                  Uredi
                </ButtonLink>
                <ActionButton
                  action={deleteBundleAction}
                  input={{ id: bundle.id }}
                  confirm={`Obrisati komplet „${bundle.name}”?`}
                  label={`Obriši ${bundle.name}`}
                  variant="ghost"
                  className="text-sale!"
                >
                  Obriši
                </ActionButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </PageShell>
  );
}
