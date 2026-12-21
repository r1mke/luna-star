import type { Metadata } from "next";

import { OrdersTable } from "@/components/admin/order-parts";
import {
  Cell,
  DataTable,
  Empty,
  PageHeader,
  Panel,
  PanelLink,
  Row,
  RowLink,
  Stat,
} from "@/components/admin/ui";
import { EXCHANGE_REASON_LABELS, EXCHANGE_TYPE_LABELS } from "@/domain/types";
import { getDashboard } from "@/server/admin/dashboard";
import { requireAdmin } from "@/server/auth/guards";
import { formatKM } from "@/shared/format";
import { formatDateTime } from "@/shared/format-date";
import { exchangeListHref } from "@/shared/schemas/admin-exchanges";
import { orderListHref } from "@/shared/schemas/admin-orders";

export const metadata: Metadata = { title: "Pregled" };

export default async function AdminPage() {
  await requireAdmin();
  const data = await getDashboard();

  return (
    <>
      <PageHeader title="Pregled" />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Nove narudžbe"
          value={String(data.newOrders)}
          hint="Čekaju telefonsku potvrdu"
          href={orderListHref({ status: "NEW" })}
        />
        <Stat
          label="Promet ovog mjeseca"
          value={formatKM(data.revenue.net)}
          hint={`Isporučenih narudžbi: ${data.revenue.orders}, umanjeno za povrate`}
          href="/admin/izvjestaji"
        />
        <Stat
          label="Pouzeće za naplatu"
          value={formatKM(data.cod.total)}
          hint={`Poslane i isporučene, nenaplaćene: ${data.cod.count}`}
        />
        <Stat
          label="Malo na zalihi"
          value={String(data.lowStockCount)}
          hint={`Varijanti sa ${data.stockLowThreshold} ili manje komada`}
        />
      </div>

      <div className="flex flex-col gap-6">
        <Panel
          title="Najnovije narudžbe"
          action={<PanelLink href="/admin/narudzbe">Sve narudžbe</PanelLink>}
        >
          <OrdersTable label="Najnovije narudžbe" orders={data.latestOrders} />
        </Panel>
        <div className="grid gap-6 xl:grid-cols-2">
          <Panel
            title={`Zahtjevi na čekanju: ${data.pendingCount}`}
            action={
              <PanelLink href={exchangeListHref({ status: "PENDING" })}>Svi zahtjevi</PanelLink>
            }
          >
            {data.pendingRequests.length === 0 ? (
              <Empty>Nema zahtjeva koji čekaju odluku.</Empty>
            ) : (
              <DataTable label="Zahtjevi na čekanju" head={["Zahtjev", "Kupac", "Razlog", "Od"]}>
                {data.pendingRequests.map((request) => (
                  <Row key={request.id}>
                    <Cell>
                      <RowLink href={`/admin/zamjene/${request.id}`}>
                        {EXCHANGE_TYPE_LABELS[request.type]} · {request.order.number}
                      </RowLink>
                    </Cell>
                    <Cell>{request.order.fullName}</Cell>
                    <Cell nowrap>{EXCHANGE_REASON_LABELS[request.reason]}</Cell>
                    <Cell nowrap>{formatDateTime(request.createdAt)}</Cell>
                  </Row>
                ))}
              </DataTable>
            )}
          </Panel>
          <Panel title="Malo na zalihi">
            {data.lowStockVariants.length === 0 ? (
              <Empty>Svih artikala ima dovoljno.</Empty>
            ) : (
              <DataTable label="Malo na zalihi" head={["Artikal", "Šifra", { right: "Stanje" }]}>
                {data.lowStockVariants.map((variant) => (
                  <Row key={variant.id}>
                    <Cell>
                      <span className="block min-w-36 font-semibold">{variant.product.name}</span>
                      <span className="block text-muted">
                        {variant.color.name}, {variant.size.label}
                      </span>
                    </Cell>
                    <Cell nowrap>{variant.sku}</Cell>
                    <Cell right className={variant.stock === 0 ? "font-bold text-sale" : undefined}>
                      {variant.stock}
                    </Cell>
                  </Row>
                ))}
              </DataTable>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
