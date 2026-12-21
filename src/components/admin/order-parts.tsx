import type { OrderRow } from "@/server/admin/orders";
import type { CustomerHistory } from "@/server/admin/customers";
import { formatKM } from "@/shared/format";
import { formatDate, formatDateTime } from "@/shared/format-date";
import { orderListHref } from "@/shared/schemas/admin-orders";

import {
  Cell,
  DataTable,
  Empty,
  Facts,
  OrderStatusPill,
  PanelLink,
  Pill,
  Row,
  RowLink,
} from "./ui";

/** Server-rendered pieces shared by the order, exchange, customer and dashboard pages. */

export function OrdersTable({ label, orders }: { label: string; orders: readonly OrderRow[] }) {
  if (orders.length === 0) return <Empty>Nema narudžbi.</Empty>;
  return (
    <DataTable
      label={label}
      head={["Broj", "Datum", "Kupac", "Grad", "Status", { right: "Ukupno" }]}
    >
      {orders.map((order) => (
        <Row key={order.id}>
          <Cell>
            <RowLink href={`/admin/narudzbe/${order.id}`}>{order.number}</RowLink>
          </Cell>
          <Cell nowrap>{formatDateTime(order.createdAt)}</Cell>
          <Cell>
            <span className="block min-w-36 font-semibold">{order.fullName}</span>
            <span className="block whitespace-nowrap text-muted">{order.phone}</span>
          </Cell>
          <Cell nowrap>{order.cityName}</Cell>
          <Cell>
            <span className="flex flex-wrap gap-1">
              <OrderStatusPill status={order.status} />
              {order.user?.isFlagged && <Pill tone="bad">Oznaka kupca</Pill>}
              {order.codCollectedAt && <Pill tone="done">Naplaćena</Pill>}
            </span>
          </Cell>
          <Cell right>{formatKM(order.total)}</Cell>
        </Row>
      ))}
    </DataTable>
  );
}

const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
const contactLink = "inline-flex min-h-11 items-center underline underline-offset-4 break-all";

export function ContactFacts({
  order,
}: {
  order: {
    fullName: string;
    phone: string;
    email: string;
    street: string;
    postalCode: string;
    cityName: string;
  };
}) {
  return (
    <Facts
      items={[
        ["Ime", <strong key="name">{order.fullName}</strong>],
        [
          "Telefon",
          <a key="phone" href={telHref(order.phone)} className={contactLink}>
            {order.phone}
          </a>,
        ],
        [
          "E-mail",
          <a key="email" href={`mailto:${order.email}`} className={contactLink}>
            {order.email}
          </a>,
        ],
        ["Adresa", `${order.street}, ${order.postalCode} ${order.cityName}`],
      ]}
    />
  );
}

export function StatsFacts({
  history,
  customerSince,
}: {
  history: CustomerHistory;
  customerSince: Date | null;
}) {
  const { stats } = history;
  return (
    <Facts
      items={[
        ["Kupac od", customerSince ? formatDate(customerSince) : "bez naloga"],
        ["Narudžbi", stats.orderCount],
        ["Potrošnja", formatKM(stats.spent)],
        ["Zamjena / povrata", `${history.exchangeCount} / ${history.returnCount}`],
        ["Otkazanih", stats.cancelledCount],
        [
          "Odbijenih pošiljki",
          stats.refusedCount > 0 ? (
            <Pill key="r" tone="bad">
              {stats.refusedCount}
            </Pill>
          ) : (
            0
          ),
        ],
      ]}
    />
  );
}

/** Contact, warnings, statistics and earlier orders of the person behind an order. */
export function CustomerSummary({
  order,
  customer,
  history,
  currentOrderId,
}: {
  order: Parameters<typeof ContactFacts>[0]["order"];
  customer: {
    id: string;
    isFlagged: boolean;
    flaggedReason: string | null;
    createdAt: Date;
  } | null;
  history: CustomerHistory;
  currentOrderId: string;
}) {
  const others = history.orders.filter((o) => o.id !== currentOrderId);
  return (
    <div className="flex flex-col gap-4">
      {customer?.isFlagged && (
        <p className="border-l-4 border-sale bg-[#FBEFEE] px-3 py-2 text-sm text-sale">
          <strong>Označen kupac:</strong> {customer.flaggedReason ?? "bez razloga"}
        </p>
      )}
      <ContactFacts order={order} />
      <div className="border-t border-line pt-4">
        <StatsFacts history={history} customerSince={customer?.createdAt ?? null} />
      </div>
      {others.length > 0 && (
        <div className="border-t border-line pt-3">
          <h3 className="text-sm font-semibold text-navy">Druge narudžbe</h3>
          <OrderLinks orders={others} />
        </div>
      )}
      <PanelLink
        href={customer ? `/admin/kupci/${customer.id}` : orderListHref({ q: order.email })}
      >
        {customer ? "Otvori kupca" : "Sve narudžbe s ovim e-mailom"}
      </PanelLink>
    </div>
  );
}

export function OrderLinks({ orders }: { orders: CustomerHistory["orders"] }) {
  return (
    <ul>
      {orders.map((o) => (
        <li key={o.id} className="flex flex-wrap items-center gap-x-3 text-sm">
          <RowLink href={`/admin/narudzbe/${o.id}`}>{o.number}</RowLink>
          <span className="text-muted">{formatDate(o.createdAt)}</span>
          <OrderStatusPill status={o.status} />
          <span className="ml-auto whitespace-nowrap">{formatKM(o.total)}</span>
        </li>
      ))}
    </ul>
  );
}

export function EventList({
  events,
  labels,
}: {
  events: readonly {
    id: string;
    toStatus: string;
    note: string | null;
    createdAt: Date;
    actor: { name: string | null; email: string } | null;
  }[];
  labels: Record<string, string>;
}) {
  return (
    <ol className="flex flex-col gap-3 text-sm">
      {events.map((event) => (
        <li key={event.id} className="border-l-2 border-gold pl-3">
          <p className="font-semibold text-navy">{labels[event.toStatus] ?? event.toStatus}</p>
          <p className="text-muted">
            {formatDateTime(event.createdAt)}
            {event.actor && ` · ${event.actor.name ?? event.actor.email}`}
          </p>
          {event.note && <p className="break-words text-navy">{event.note}</p>}
        </li>
      ))}
    </ol>
  );
}
