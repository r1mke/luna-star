import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  CodForm,
  OrderNoteForm,
  OrderStatusForm,
  ReturnForm,
} from "@/components/admin/order-forms";
import { CustomerSummary, EventList } from "@/components/admin/order-parts";
import {
  Cell,
  DataTable,
  Empty,
  ExchangeStatusPill,
  Facts,
  OrderStatusPill,
  PageHeader,
  Panel,
  Pill,
  Row,
  RowLink,
} from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui";
import { canMarkCodCollected, manualNextStatuses } from "@/domain/order-admin";
import { EXCHANGE_TYPE_LABELS, ORDER_STATUS_LABELS } from "@/domain/types";
import { getCustomerHistory } from "@/server/admin/customers";
import { getOrderDetail, type OrderDetail } from "@/server/admin/orders";
import { requireAdmin } from "@/server/auth/guards";
import { getShopSettings } from "@/server/settings";
import { formatKM } from "@/shared/format";
import { formatDateTime } from "@/shared/format-date";
import { ZONE_LABELS } from "@/shared/schemas/admin-orders";
import { trackingLink } from "@/shared/tracking";

export const metadata: Metadata = { title: "Narudžba" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [order, settings] = await Promise.all([getOrderDetail(id), getShopSettings()]);
  if (!order) notFound();
  const history = await getCustomerHistory({ userId: order.userId, email: order.email });
  const delivered = canMarkCodCollected(order.status);

  return (
    <>
      <PageHeader
        title={`Narudžba ${order.number}`}
        back={{ href: "/admin/narudzbe", label: "Narudžbe" }}
        badge={<OrderStatusPill status={order.status} />}
      >
        <ButtonLink href={`/admin/narudzbe/${order.id}/otpremnica`} variant="outline">
          Otpremnica
        </ButtonLink>
      </PageHeader>

      {/* Phone: next step and customer, then items, then note and history. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:grid-rows-[auto_1fr]">
        <div className="order-2 flex min-w-0 flex-col gap-6 lg:order-1 lg:row-span-2">
          <ItemsPanel order={order} />
          {delivered && (
            <Panel title="Evidentiraj povrat">
              <ReturnForm
                orderId={order.id}
                items={order.items.map((item) => ({
                  id: item.id,
                  name: item.productName,
                  details: [item.colorName, item.sizeLabel].filter(Boolean).join(", "),
                  returnable: item.returnable,
                  finalUnitPrice: item.finalUnitPrice,
                }))}
                shippingFee={order.shippingFee}
                shippingRefunded={order.shippingRefunded}
              />
            </Panel>
          )}
          <RequestsPanel order={order} />
          <Panel title="E-mail obavijesti">
            <EmailLog order={order} />
          </Panel>
        </div>

        <div className="order-1 flex min-w-0 flex-col gap-6 lg:order-2">
          <Panel title="Sljedeći korak">
            <OrderStatusForm
              orderId={order.id}
              status={order.status}
              next={manualNextStatuses(order.status)}
              courierName={order.courierName ?? settings.shipping.courierName}
            />
          </Panel>
          <Panel title="Dostava i naplata">
            <DeliveryFacts order={order} trackingUrl={settings.shipping.trackingUrl} />
            {delivered && <CodForm orderId={order.id} collected={order.codCollectedAt !== null} />}
          </Panel>
          <Panel title="Kupac">
            <CustomerSummary
              order={order}
              customer={order.user}
              history={history}
              currentOrderId={order.id}
            />
          </Panel>
        </div>
        <div className="order-3 flex min-w-0 flex-col gap-6">
          <Panel title="Interna bilješka">
            <OrderNoteForm orderId={order.id} note={order.internalNote} />
          </Panel>
          <Panel title="Historija">
            <EventList events={order.events} labels={ORDER_STATUS_LABELS} />
          </Panel>
        </div>
      </div>
    </>
  );
}

function ItemsPanel({ order }: { order: OrderDetail }) {
  return (
    <Panel title="Artikli">
      {order.customerNote && (
        <p className="mb-4 border-l-4 border-gold bg-cream px-3 py-2 text-sm break-words">
          <strong>Napomena kupca:</strong> {order.customerNote}
        </p>
      )}
      <DataTable
        label="Artikli narudžbe"
        head={["Artikal", { right: "Kom." }, { right: "Cijena" }, { right: "Iznos" }, "Šifra"]}
      >
        {order.items.map((item) => (
          <Row key={item.id}>
            <Cell>
              <span className="block min-w-40 font-semibold">{item.productName}</span>
              <span className="block text-muted">
                {[item.colorName, item.sizeLabel].filter(Boolean).join(", ")}
              </span>
              {item.returnedQuantity > 0 && (
                <Pill tone="quiet">
                  Vraćeno {item.returnedQuantity}/{item.quantity}
                </Pill>
              )}
            </Cell>
            <Cell right>{item.quantity}</Cell>
            <Cell right>
              {formatKM(item.finalUnitPrice)}
              {item.finalUnitPrice < item.unitPrice && (
                <>
                  <s className="block text-muted">{formatKM(item.unitPrice)}</s>
                  <span className="block text-xs text-sale">{item.discountLabel}</span>
                </>
              )}
            </Cell>
            <Cell right>{formatKM(item.finalUnitPrice * item.quantity)}</Cell>
            <Cell nowrap>{item.sku}</Cell>
          </Row>
        ))}
      </DataTable>
      <dl className="mt-4 ml-auto grid max-w-xs grid-cols-2 gap-y-1 border-t border-line pt-4 text-sm">
        <Amount label="Artikli" value={formatKM(order.subtotal)} />
        {order.discountTotal > 0 && (
          <Amount label="Popust" value={formatKM(-order.discountTotal)} />
        )}
        <Amount label="Dostava" value={formatKM(order.shippingFee)} />
        <Amount label="Ukupno" value={formatKM(order.total)} strong />
      </dl>
    </Panel>
  );
}

function Amount({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <>
      <dt className={strong ? "font-bold" : "text-muted"}>{label}</dt>
      <dd className={`text-right whitespace-nowrap tabular-nums ${strong ? "font-bold" : ""}`}>
        {value}
      </dd>
    </>
  );
}

function DeliveryFacts({ order, trackingUrl }: { order: OrderDetail; trackingUrl: string }) {
  const link = order.trackingNumber ? trackingLink(trackingUrl, order.trackingNumber) : null;
  return (
    <Facts
      items={[
        ["Naručeno", formatDateTime(order.createdAt)],
        ["Zona", ZONE_LABELS[order.zone]],
        order.courierName ? ["Kurir", order.courierName] : null,
        order.trackingNumber
          ? [
              "Pošiljka",
              link ? (
                <a
                  key="tracking"
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4"
                >
                  {order.trackingNumber}
                </a>
              ) : (
                order.trackingNumber
              ),
            ]
          : null,
        order.shippedAt ? ["Poslano", formatDateTime(order.shippedAt)] : null,
        order.deliveredAt ? ["Isporučeno", formatDateTime(order.deliveredAt)] : null,
        order.cancelledReason ? ["Razlog otkazivanja", order.cancelledReason] : null,
        [
          "Pouzeće",
          order.codCollectedAt
            ? `naplaćeno ${formatDateTime(order.codCollectedAt)}`
            : formatKM(order.total),
        ],
      ]}
    />
  );
}

function RequestsPanel({ order }: { order: OrderDetail }) {
  if (order.exchangeRequests.length === 0) return null;
  return (
    <Panel title="Zamjene i povrati">
      <DataTable
        label="Zamjene i povrati"
        head={["Zahtjev", "Datum", "Status", { right: "Povrat" }]}
      >
        {order.exchangeRequests.map((request) => (
          <Row key={request.id}>
            <Cell>
              <RowLink href={`/admin/zamjene/${request.id}`}>
                {EXCHANGE_TYPE_LABELS[request.type]}
              </RowLink>
            </Cell>
            <Cell nowrap>{formatDateTime(request.createdAt)}</Cell>
            <Cell>
              <ExchangeStatusPill status={request.status} />
            </Cell>
            <Cell right>
              {request.refundAmount === null ? "–" : formatKM(request.refundAmount)}
            </Cell>
          </Row>
        ))}
      </DataTable>
    </Panel>
  );
}

function EmailLog({ order }: { order: OrderDetail }) {
  if (order.emailLogs.length === 0) return <Empty>Još nije poslan nijedan e-mail.</Empty>;
  return (
    <DataTable label="Poslani e-mailovi" head={["Vrijeme", "Naslov", "Primalac", "Status"]}>
      {order.emailLogs.map((log) => (
        <Row key={log.id}>
          <Cell nowrap>{formatDateTime(log.createdAt)}</Cell>
          <Cell>{log.subject}</Cell>
          <Cell nowrap>{log.to}</Cell>
          <Cell>
            <Pill tone={log.status === "SENT" ? "done" : "bad"}>
              {log.status === "SENT" ? "Poslano" : "Nije poslano"}
            </Pill>
          </Cell>
        </Row>
      ))}
    </DataTable>
  );
}
