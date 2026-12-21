import type { Metadata } from "next";

import { ActionButton } from "@/components/admin/catalog/action-button";
import { Card, EmptyState, PageShell, StatusPill } from "@/components/admin/catalog/page-shell";
import { formatPeriod } from "@/components/admin/catalog/period";
import { PHASE_TONES } from "@/components/admin/catalog/tones";
import { ButtonLink } from "@/components/ui";
import { DISCOUNT_PHASE_LABELS, type DiscountPhase } from "@/domain/discount-admin";
import { listAdminDiscounts, type AdminDiscount } from "@/server/admin/discounts";
import { requireAdmin } from "@/server/auth/guards";
import { formatKM } from "@/shared/format";

import { deleteDiscountAction, setDiscountActiveAction } from "./actions";

export const metadata: Metadata = { title: "Sniženja" };

const GROUPS: { title: string; phases: DiscountPhase[] }[] = [
  { title: "Aktivna", phases: ["ACTIVE", "WAITING"] },
  { title: "Zakazana", phases: ["SCHEDULED"] },
  { title: "Isključena", phases: ["OFF"] },
  { title: "Istekla", phases: ["EXPIRED"] },
];
const DAYS = ["pon", "uto", "sri", "čet", "pet", "sub", "ned"];

export default async function DiscountsPage() {
  await requireAdmin();
  const discounts = await listAdminDiscounts(new Date());
  return (
    <PageShell
      title="Sniženja"
      actions={<ButtonLink href="/admin/snizenja/novo">Novo sniženje</ButtonLink>}
    >
      {discounts.length === 0 && <EmptyState>Još nema sniženja.</EmptyState>}
      <div className="space-y-6">
        {GROUPS.map(({ title, phases }) => {
          const rows = discounts.filter((d) => phases.includes(d.phase));
          if (rows.length === 0) return null;
          return (
            <Card key={title} title={title}>
              <ul className="divide-y divide-line border-t border-line">
                {rows.map((d) => (
                  <DiscountRow key={d.id} discount={d} />
                ))}
              </ul>
            </Card>
          );
        })}
      </div>
    </PageShell>
  );
}

function DiscountRow({ discount: d }: { discount: AdminDiscount }) {
  const targets =
    d.scope === "ALL"
      ? "svi proizvodi"
      : d.targets.slice(0, 4).join(", ") +
        (d.targets.length > 4 ? ` i još ${d.targets.length - 4}` : "");
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <div className="min-w-56 flex-1">
        <p className="font-semibold break-words">
          {d.label}{" "}
          <span className="whitespace-nowrap text-sale">
            −{d.valueType === "PERCENT" ? `${d.value}%` : formatKM(d.value)}
          </span>
        </p>
        <p className="mt-0.5 text-sm break-words text-muted">
          {targets}
          {d.kind === "WEEKLY" && ` · ${d.weekdays.map((day) => DAYS[day - 1]).join(", ")}`}
          {" · "}
          {formatPeriod(d.startsAt, d.endsAt)}
        </p>
      </div>
      <StatusPill tone={PHASE_TONES[d.phase]}>{DISCOUNT_PHASE_LABELS[d.phase]}</StatusPill>
      <div className="flex flex-wrap">
        <ActionButton
          action={setDiscountActiveAction}
          input={{ id: d.id, active: !d.active }}
          label={`${d.active ? "Isključi" : "Uključi"} ${d.label}`}
          variant="ghost"
        >
          {d.active ? "Isključi" : "Uključi"}
        </ActionButton>
        <ButtonLink
          href={`/admin/snizenja/${d.id}`}
          variant="ghost"
          aria-label={`Uredi ${d.label}`}
        >
          Uredi
        </ButtonLink>
        <ActionButton
          action={deleteDiscountAction}
          input={{ id: d.id }}
          confirm={`Obrisati sniženje „${d.label}”?`}
          label={`Obriši ${d.label}`}
          variant="ghost"
          className="text-sale!"
        >
          Obriši
        </ActionButton>
      </div>
    </li>
  );
}
