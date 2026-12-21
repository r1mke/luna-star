import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  BackLink,
  ExchangeStatusPill,
  Notice,
  PageTitle,
  SectionTitle,
  Timeline,
  TrackingInfo,
} from "@/components/account/parts";
import {
  EXCHANGE_REASON_LABELS,
  EXCHANGE_STATUS_LABELS,
  EXCHANGE_TYPE_LABELS,
} from "@/domain/types";
import { requireUser } from "@/server/auth/guards";
import { getRequest, type RequestDetail } from "@/server/exchanges/customer-queries";
import { formatKM } from "@/shared/format";
import { formatDate, formatDateTime } from "@/shared/format-date";

export const metadata: Metadata = { title: "Zahtjev" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const REFUND_METHODS = {
  CASH_IN_STORE: "gotovina u butiku",
  BANK_TRANSFER: "uplata na račun",
} as const;

export default async function RequestPage({ params, searchParams }: Props) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const user = await requireUser({ returnTo: `/moj-nalog/zahtjevi/${encodeURIComponent(id)}` });
  const request = await getRequest(user.id, id);
  if (!request) notFound();

  return (
    <>
      <BackLink href="/moj-nalog/zahtjevi">Moji zahtjevi</BackLink>
      <PageTitle intro={`Poslano ${formatDateTime(request.createdAt)}`}>
        {EXCHANGE_TYPE_LABELS[request.type]}
      </PageTitle>
      <div className="mb-6">
        <ExchangeStatusPill status={request.status} />
      </div>
      <div className="mb-8 space-y-3 empty:hidden">
        {query.novo === "1" && request.status === "PENDING" && (
          <Notice>Zahtjev je poslan. Javit ćemo vam se čim ga pregledamo.</Notice>
        )}
        {request.reservedUntil && (
          <Notice>
            Novi artikal čuvamo za vas do {formatDateTime(request.reservedUntil)}. Ako vaš artikal
            ne stigne do tada, zahtjev ističe.
          </Notice>
        )}
        {request.status === "EXPIRED" && (
          <Notice tone="error">
            Zahtjev je istekao jer artikal nije stigao u roku. Ako ste ga već poslali, nazovite nas.
          </Notice>
        )}
        {request.decisionMessage && (
          <Notice>
            <strong className="block">Poruka butika</strong>
            <span className="break-words whitespace-pre-line">{request.decisionMessage}</span>
          </Notice>
        )}
      </div>

      <div className="grid gap-10 md:grid-cols-[1fr_260px]">
        <div className="min-w-0 space-y-10">
          <Items request={request} />
          <section aria-labelledby="request-reason">
            <SectionTitle id="request-reason">Razlog</SectionTitle>
            <p className="mt-2">{EXCHANGE_REASON_LABELS[request.reason]}</p>
            {request.customerNote && (
              <p className="mt-1 break-words whitespace-pre-line text-muted">
                {request.customerNote}
              </p>
            )}
          </section>
        </div>
        <div className="space-y-10">
          <section aria-labelledby="request-timeline">
            <SectionTitle id="request-timeline">Tok zahtjeva</SectionTitle>
            <Timeline
              events={request.events.map((e) => ({
                id: e.id,
                at: e.at,
                label: EXCHANGE_STATUS_LABELS[e.status],
              }))}
            />
          </section>
          {request.tracking && (
            <section aria-labelledby="request-tracking">
              <SectionTitle id="request-tracking">Nova pošiljka</SectionTitle>
              <TrackingInfo tracking={request.tracking} />
            </section>
          )}
          {request.refund && (
            <section aria-labelledby="request-refund">
              <SectionTitle id="request-refund">Povrat novca</SectionTitle>
              <p className="mt-2">
                <strong>{formatKM(request.refund.amount)}</strong>
                {request.refund.method && `, ${REFUND_METHODS[request.refund.method]}`}
              </p>
              <p className="text-sm text-muted">
                {request.refund.paidAt
                  ? `Isplaćeno ${formatDate(request.refund.paidAt)}`
                  : "Još nije isplaćeno"}
              </p>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

function Items({ request }: { request: RequestDetail }) {
  const variant = (v: { colorName: string; sizeLabel: string | null }) =>
    v.sizeLabel ? `${v.colorName}, ${v.sizeLabel}` : v.colorName;
  return (
    <section aria-labelledby="request-items">
      <SectionTitle id="request-items">Artikli</SectionTitle>
      <p className="mt-1 text-sm text-muted">
        Iz narudžbe{" "}
        <Link
          href={`/moj-nalog/narudzbe/${request.orderNumber}`}
          className="inline-flex min-h-11 items-center font-semibold text-navy underline underline-offset-4"
        >
          {request.orderNumber}
        </Link>
      </p>
      <ul className="divide-y divide-line border-y border-line">
        {request.items.map((item) => (
          <li key={item.id} className="py-3">
            <p className="font-semibold">
              {item.productName} <span className="font-normal text-muted">× {item.quantity}</span>
            </p>
            <p className="text-sm text-muted">
              {variant(item)}
              {item.replacement && (
                <>
                  {" "}
                  <span aria-hidden="true">→</span>
                  <span className="sr-only">zamjena za</span>{" "}
                  <strong className="text-navy">{variant(item.replacement)}</strong>
                </>
              )}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
