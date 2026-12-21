import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ExchangeNoteForm, ExchangeProcessForm } from "@/components/admin/exchange-forms";
import { CustomerSummary, EventList } from "@/components/admin/order-parts";
import {
  Cell,
  DataTable,
  ExchangeStatusPill,
  Facts,
  OrderStatusPill,
  PageHeader,
  Panel,
  Pill,
  Row,
  RowLink,
} from "@/components/admin/ui";
import { refundAmount, reservationDeadline } from "@/domain/exchange";
import {
  EXCHANGE_REASON_LABELS,
  EXCHANGE_STATUS_LABELS,
  EXCHANGE_TYPE_LABELS,
  RETURN_CONDITION_LABELS,
} from "@/domain/types";
import { requireAdmin } from "@/server/auth/guards";
import { getExchangeDetail, type ExchangeDetail } from "@/server/exchanges/admin-queries";
import { getShopSettings } from "@/server/settings";
import { formatKM } from "@/shared/format";
import { formatDate, formatDateTime } from "@/shared/format-date";
import { REFUND_METHOD_LABELS } from "@/shared/schemas/admin-orders";
import { trackingLink } from "@/shared/tracking";

export const metadata: Metadata = { title: "Zahtjev" };

const variantText = (color: string, size: string | null) =>
  [color, size].filter(Boolean).join(", ");

export default async function ExchangePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [detail, settings] = await Promise.all([getExchangeDetail(id), getShopSettings()]);
  if (!detail) notFound();
  const { request, history, variants, shippingRefunded } = detail;

  return (
    <>
      <PageHeader
        title={`${EXCHANGE_TYPE_LABELS[request.type]} · ${request.order.number}`}
        back={{ href: "/admin/zamjene", label: "Zamjene i povrati" }}
        badge={<ExchangeStatusPill status={request.status} />}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <RequestPanel request={request} trackingUrl={settings.shipping.trackingUrl} />
          <Panel title={request.status === "PENDING" ? "Odluka" : "Sljedeći korak"}>
            <ExchangeProcessForm
              requestId={request.id}
              type={request.type}
              status={request.status}
              items={request.items.map((item) => ({
                id: item.id,
                label: `${item.orderItem.productName} (${variantText(item.orderItem.colorName, item.orderItem.sizeLabel)})`,
                quantity: item.quantity,
                unitPrice: item.orderItem.unitPrice,
                newVariantId: item.newVariantId,
                options: variants
                  .filter((v) => v.productId === item.orderItem.productId)
                  .map((v) => ({
                    id: v.id,
                    label: variantText(v.color.name, v.size.label),
                    stock: v.stock,
                    price: v.priceOverride ?? v.product.basePrice,
                  })),
              }))}
              refund={refundAmount(
                request.items.map((item) => ({
                  finalUnitPrice: item.orderItem.finalUnitPrice,
                  quantity: item.quantity,
                })),
              )}
              shippingFee={request.order.shippingFee}
              shippingRefunded={shippingRefunded}
            />
          </Panel>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Kupac">
            <CustomerSummary
              order={request.order}
              customer={request.user}
              history={history}
              currentOrderId={request.order.id}
            />
          </Panel>
          <Panel title="Interna bilješka">
            <ExchangeNoteForm requestId={request.id} note={request.internalNote} />
          </Panel>
          <Panel title="Historija">
            <EventList events={request.events} labels={EXCHANGE_STATUS_LABELS} />
          </Panel>
        </div>
      </div>
    </>
  );
}

/** Only links that are safe to open from the admin (uploads are https or same-site paths). */
const isSafePhoto = (url: string) => url.startsWith("https://") || /^\/[^/\\]/.test(url);

function RequestPanel({
  request,
  trackingUrl,
}: {
  request: ExchangeDetail["request"];
  trackingUrl: string;
}) {
  const { order } = request;
  const tracking = request.newTrackingNumber
    ? trackingLink(trackingUrl, request.newTrackingNumber)
    : null;
  const isExchange = request.type === "EXCHANGE";
  return (
    <Panel title="Zahtjev">
      <Facts
        items={[
          [
            "Narudžba",
            <span key="order" className="flex flex-wrap items-center gap-2">
              <RowLink href={`/admin/narudzbe/${order.id}`}>{order.number}</RowLink>
              <OrderStatusPill status={order.status} />
            </span>,
          ],
          ["Zatraženo", formatDateTime(request.createdAt)],
          order.deliveredAt ? ["Isporučeno", formatDate(order.deliveredAt)] : null,
          ["Razlog", EXCHANGE_REASON_LABELS[request.reason]],
          request.customerNote ? ["Napomena kupca", request.customerNote] : null,
          request.photoUrl && isSafePhoto(request.photoUrl)
            ? [
                "Fotografija",
                <a
                  key="photo"
                  href={request.photoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center underline underline-offset-4"
                >
                  Otvori fotografiju
                </a>,
              ]
            : null,
          request.decisionMessage ? ["Poruka kupcu", request.decisionMessage] : null,
          request.decidedAt
            ? [
                request.status === "REJECTED" ? "Odbijeno" : "Odobreno",
                `${formatDateTime(request.decidedAt)}${
                  request.decidedBy ? ` · ${request.decidedBy.name ?? request.decidedBy.email}` : ""
                }`,
              ]
            : null,
          isExchange && request.status === "APPROVED" && request.decidedAt
            ? [
                "Rezervisano do",
                `${formatDateTime(reservationDeadline(request.decidedAt))}. Ako artikal ne stigne, komad se automatski vraća na zalihu.`,
              ]
            : null,
          request.newTrackingNumber
            ? [
                "Nova pošiljka",
                tracking ? (
                  <a
                    key="tracking"
                    href={tracking}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-4"
                  >
                    {request.newTrackingNumber}
                  </a>
                ) : (
                  request.newTrackingNumber
                ),
              ]
            : null,
          request.refundAmount !== null && request.refundMethod
            ? [
                "Povrat novca",
                `${formatKM(request.refundAmount)}, ${REFUND_METHOD_LABELS[request.refundMethod].toLowerCase()}`,
              ]
            : null,
        ]}
      />
      <div className="mt-4 border-t border-line pt-3">
        <DataTable
          label="Artikli zahtjeva"
          head={[
            "Artikal",
            { right: "Kom." },
            { right: "Cijena" },
            ...(isExchange ? ["Zamjena za"] : []),
            "Stanje robe",
          ]}
        >
          {request.items.map((item) => (
            <Row key={item.id}>
              <Cell>
                <span className="block min-w-36 font-semibold">{item.orderItem.productName}</span>
                <span className="block text-muted">
                  {variantText(item.orderItem.colorName, item.orderItem.sizeLabel)} ·{" "}
                  {item.orderItem.sku}
                </span>
              </Cell>
              <Cell right>{item.quantity}</Cell>
              <Cell right>{formatKM(item.orderItem.finalUnitPrice)}</Cell>
              {isExchange && (
                <Cell>
                  {item.newVariant ? (
                    <>
                      <span className="block font-semibold whitespace-nowrap">
                        {variantText(item.newVariant.color.name, item.newVariant.size.label)}
                      </span>
                      {request.status === "PENDING" && (
                        <Pill tone={item.newVariant.stock >= item.quantity ? "done" : "bad"}>
                          Na stanju: {item.newVariant.stock}
                        </Pill>
                      )}
                    </>
                  ) : (
                    "–"
                  )}
                </Cell>
              )}
              <Cell nowrap>
                {item.condition ? RETURN_CONDITION_LABELS[item.condition] : "čeka prijem"}
              </Cell>
            </Row>
          ))}
        </DataTable>
      </div>
    </Panel>
  );
}
