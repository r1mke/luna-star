import type { Metadata } from "next";
import Form from "next/form";

import { Options, SelectField, TextField } from "@/components/admin/fields";
import {
  Cell,
  DataTable,
  Empty,
  ExchangeStatusPill,
  PageHeader,
  Pager,
  Panel,
  PanelLink,
  Row,
  RowLink,
} from "@/components/admin/ui";
import { Button } from "@/components/ui";
import {
  EXCHANGE_REASON_LABELS,
  EXCHANGE_STATUS_LABELS,
  EXCHANGE_TYPE_LABELS,
} from "@/domain/types";
import { requireAdmin } from "@/server/auth/guards";
import { listExchangeRequests } from "@/server/exchanges/admin-queries";
import { formatDateTime } from "@/shared/format-date";
import { LIMITS } from "@/shared/limits";
import type { RawSearchParams } from "@/shared/schemas/admin-common";
import { exchangeListHref, parseExchangeListQuery } from "@/shared/schemas/admin-exchanges";

export const metadata: Metadata = { title: "Zamjene i povrati" };

export default async function ExchangesPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requireAdmin();
  const query = parseExchangeListQuery(await searchParams);
  const result = await listExchangeRequests(query);
  const filtered = exchangeListHref({ ...query, page: 1 }) !== "/admin/zamjene";

  return (
    <>
      <PageHeader title="Zamjene i povrati" />
      <Form
        key={exchangeListHref(query)}
        action="/admin/zamjene"
        role="search"
        aria-label="Filteri zahtjeva"
        className="mb-6 grid gap-4 rounded-sm border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="sm:col-span-2">
          <TextField
            id="q"
            name="q"
            type="search"
            label="Pretraga"
            placeholder="Broj narudžbe, ime, telefon ili e-mail"
            maxLength={LIMITS.ADMIN_SEARCH_MAX}
            defaultValue={query.q ?? ""}
          />
        </div>
        <SelectField id="status" name="status" label="Status" defaultValue={query.status ?? ""}>
          <option value="">Svi</option>
          <Options labels={EXCHANGE_STATUS_LABELS} />
        </SelectField>
        <SelectField id="vrsta" name="vrsta" label="Vrsta" defaultValue={query.type ?? ""}>
          <option value="">Sve</option>
          <Options labels={EXCHANGE_TYPE_LABELS} />
        </SelectField>
        <div className="flex items-center gap-4 sm:col-span-2 lg:col-span-4">
          <Button type="submit">Prikaži</Button>
          {filtered && <PanelLink href="/admin/zamjene">Poništi filtere</PanelLink>}
        </div>
      </Form>

      <Panel title={`Pronađeno: ${result.total}`}>
        {result.items.length === 0 ? (
          <Empty>Nema zahtjeva.</Empty>
        ) : (
          <DataTable
            label="Lista zahtjeva"
            head={["Zahtjev", "Datum", "Kupac", "Artikli", "Razlog", "Status"]}
          >
            {result.items.map((request) => (
              <Row key={request.id}>
                <Cell>
                  <RowLink href={`/admin/zamjene/${request.id}`}>
                    {EXCHANGE_TYPE_LABELS[request.type]} · {request.order.number}
                  </RowLink>
                </Cell>
                <Cell nowrap>{formatDateTime(request.createdAt)}</Cell>
                <Cell>
                  <span className="block min-w-36 font-semibold">{request.order.fullName}</span>
                  <span className="block whitespace-nowrap text-muted">{request.order.phone}</span>
                </Cell>
                <Cell>
                  <span className="block min-w-40">
                    {request.items
                      .map((item) => `${item.quantity} × ${item.orderItem.productName}`)
                      .join(", ")}
                  </span>
                </Cell>
                <Cell nowrap>{EXCHANGE_REASON_LABELS[request.reason]}</Cell>
                <Cell>
                  <ExchangeStatusPill status={request.status} />
                </Cell>
              </Row>
            ))}
          </DataTable>
        )}
      </Panel>
      <Pager
        page={result.page}
        pageCount={result.pageCount}
        href={(page) => exchangeListHref({ ...query, page })}
      />
    </>
  );
}
