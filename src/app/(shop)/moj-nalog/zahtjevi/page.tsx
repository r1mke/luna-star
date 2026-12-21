import type { Metadata } from "next";
import Link from "next/link";

import {
  AccountPagination,
  EmptyState,
  ExchangeStatusPill,
  PageTitle,
  pageParam,
} from "@/components/account/parts";
import { ButtonLink } from "@/components/ui";
import { EXCHANGE_TYPE_LABELS } from "@/domain/types";
import { requireUser } from "@/server/auth/guards";
import { listRequests } from "@/server/exchanges/customer-queries";
import { formatDate } from "@/shared/format-date";

export const metadata: Metadata = { title: "Moji zahtjevi" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function RequestsPage({ searchParams }: Props) {
  const user = await requireUser({ returnTo: "/moj-nalog/zahtjevi" });
  const result = await listRequests(user.id, pageParam((await searchParams).stranica));
  return (
    <>
      <PageTitle>Zahtjevi za zamjenu i povrat</PageTitle>
      {result.total > 0 ? (
        <ul className="space-y-3" data-testid="request-list">
          {result.items.map((r) => (
            <li key={r.id}>
              <Link
                href={`/moj-nalog/zahtjevi/${r.id}`}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border border-line p-4 hover:border-navy"
              >
                <span className="min-w-0">
                  <span className="block font-bold">
                    {EXCHANGE_TYPE_LABELS[r.type]} · {r.orderNumber}
                  </span>
                  <span className="text-sm text-muted">
                    {formatDate(r.createdAt)} ·{" "}
                    {r.items.map((i) => `${i.productName} × ${i.quantity}`).join(", ")}
                  </span>
                </span>
                <ExchangeStatusPill status={r.status} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState action={<ButtonLink href="/moj-nalog/narudzbe">Moje narudžbe</ButtonLink>}>
          Nemate zahtjeva. Zamjenu ili povrat možete zatražiti iz isporučene narudžbe.
        </EmptyState>
      )}
      <AccountPagination
        basePath="/moj-nalog/zahtjevi"
        page={result.page}
        pageCount={result.pageCount}
      />
    </>
  );
}
