import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  BackLink,
  Notice,
  OrderStatusPill,
  PageTitle,
  SectionTitle,
  Timeline,
  TrackingInfo,
} from "@/components/account/parts";
import { ButtonLink, Price } from "@/components/ui";
import { ORDER_STATUS_LABELS } from "@/domain/types";
import { getOrder, type OrderDetail } from "@/server/account/orders";
import { requireUser } from "@/server/auth/guards";
import { formatKM } from "@/shared/format";
import { formatDate, formatDateTime } from "@/shared/format-date";

export const metadata: Metadata = { title: "Narudžba" };

type Props = { params: Promise<{ number: string }> };

export default async function OrderPage({ params }: Props) {
  const { number } = await params;
  const path = `/moj-nalog/narudzbe/${encodeURIComponent(number)}`;
  const user = await requireUser({ returnTo: path });
  const order = await getOrder(user.id, number, new Date());
  if (!order) notFound();

  return (
    <>
      <BackLink href="/moj-nalog/narudzbe">Moje narudžbe</BackLink>
      <PageTitle intro={`Naručeno ${formatDateTime(order.createdAt)}`}>
        Narudžba {order.number}
      </PageTitle>
      <div className="mb-6">
        <OrderStatusPill status={order.status} />
      </div>
      {order.cancelledReason && (
        <div className="mb-6">
          <Notice>Razlog otkazivanja: {order.cancelledReason}</Notice>
        </div>
      )}

      <div className="grid gap-10 md:grid-cols-[1fr_260px]">
        <div className="min-w-0 space-y-10">
          <Items order={order} />
          <ExchangeSection order={order} path={path} />
        </div>
        <div className="space-y-10">
          {order.events.length > 0 && (
            <section aria-labelledby="order-timeline">
              <SectionTitle id="order-timeline">Tok narudžbe</SectionTitle>
              <Timeline
                events={order.events.map((e) => ({
                  id: e.id,
                  at: e.at,
                  label: ORDER_STATUS_LABELS[e.status],
                }))}
              />
            </section>
          )}
          {order.tracking && (
            <section aria-labelledby="order-tracking">
              <SectionTitle id="order-tracking">Pošiljka</SectionTitle>
              <TrackingInfo tracking={order.tracking} />
            </section>
          )}
          <section aria-labelledby="order-address">
            <SectionTitle id="order-address">Adresa za dostavu</SectionTitle>
            <address className="mt-3 leading-relaxed break-words not-italic">
              {order.fullName}
              <br />
              {order.street}
              <br />
              {order.postalCode} {order.cityName}
              <br />
              {order.phone}
              <br />
              {order.email}
            </address>
            {order.customerNote && (
              <p className="mt-3 text-sm break-words text-muted">Napomena: {order.customerNote}</p>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function Items({ order }: { order: OrderDetail }) {
  return (
    <section aria-labelledby="order-items">
      <SectionTitle id="order-items">Artikli</SectionTitle>
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {order.items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-semibold">
                {item.productName} <span className="font-normal text-muted">× {item.quantity}</span>
              </p>
              <p className="text-sm text-muted">
                {item.colorName}
                {item.sizeLabel && ` · ${item.sizeLabel}`}
                {item.isBundle && " · Komplet"}
                {item.discountLabel && ` · ${item.discountLabel}`}
                {item.returnedQuantity > 0 && ` · Vraćeno: ${item.returnedQuantity}`}
              </p>
              <Price amount={item.finalUnitPrice} oldAmount={item.unitPrice} className="text-sm" />
            </div>
            <p className="font-bold whitespace-nowrap">
              {formatKM(item.finalUnitPrice * item.quantity)}
            </p>
          </li>
        ))}
      </ul>
      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Međuzbir</dt>
          <dd className="font-semibold">{formatKM(order.subtotal)}</dd>
        </div>
        {order.discountTotal > 0 && (
          <div className="flex justify-between text-sale">
            <dt>Popust</dt>
            <dd className="font-semibold">−{formatKM(order.discountTotal)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-muted">Dostava</dt>
          <dd className="font-semibold">
            {order.shippingFee === 0 ? "Besplatna" : formatKM(order.shippingFee)}
          </dd>
        </div>
        <div className="flex justify-between border-t border-line pt-3 text-base">
          <dt className="font-bold">Ukupno (pouzećem)</dt>
          <dd className="font-bold" data-testid="order-total">
            {formatKM(order.total)}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function ExchangeSection({ order, path }: { order: OrderDetail; path: string }) {
  const { availability, requests } = order;
  const expired = !availability.ok && availability.reason === "WINDOW_EXPIRED";
  if (!availability.ok && !expired && requests.length === 0) return null;
  return (
    <section aria-labelledby="order-exchange">
      <SectionTitle id="order-exchange">Zamjena i povrat</SectionTitle>
      {requests.length > 0 && (
        <ul className="mt-2">
          {requests.map((r) => (
            <li key={r.id}>
              <Link
                href={`/moj-nalog/zahtjevi/${r.id}`}
                className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
              >
                Zahtjev od {formatDate(r.createdAt)}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {availability.ok && (
        <>
          <p className="mt-2 text-muted">
            Zahtjev možete poslati do {formatDateTime(availability.deadline)}.
          </p>
          <ButtonLink href={`${path}/zahtjev`} className="mt-4">
            Zatraži zamjenu ili povrat
          </ButtonLink>
        </>
      )}
      {expired && availability.deadline && (
        <p className="mt-2 text-muted">
          Rok za zamjenu ili povrat istekao je {formatDateTime(availability.deadline)}.
        </p>
      )}
    </section>
  );
}
