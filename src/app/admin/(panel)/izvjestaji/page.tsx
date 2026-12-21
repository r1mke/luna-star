import type { Metadata } from "next";
import Form from "next/form";
import type { ReactNode } from "react";

import { SelectField, TextField } from "@/components/admin/fields";
import { Cell, DataTable, Empty, PageHeader, Panel, Row, Stat } from "@/components/admin/ui";
import { Button, buttonClasses } from "@/components/ui";
import { sarajevoDate } from "@/domain/time";
import { EXCHANGE_REASON_LABELS, EXCHANGE_TYPE_LABELS } from "@/domain/types";
import {
  getBestSellers,
  getCategoryReport,
  getReturnsReport,
  getRevenueReport,
  type SalesRow,
} from "@/server/admin/reports";
import { requireAdmin } from "@/server/auth/guards";
import { formatKM } from "@/shared/format";
import { formatDay } from "@/shared/format-date";
import type { RawSearchParams } from "@/shared/schemas/admin-common";
import {
  parseReportQuery,
  REPORT_KIND_LABELS,
  reportExportHref,
  type ReportKind,
  type ReportQuery,
} from "@/shared/schemas/admin-reports";

export const metadata: Metadata = { title: "Izvještaji" };

const BEST_SELLERS = 20;

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requireAdmin();
  const query = parseReportQuery(await searchParams, sarajevoDate(new Date()));
  const [revenue, categories, products, returns] = await Promise.all([
    getRevenueReport(query),
    getCategoryReport(query),
    getBestSellers(query, BEST_SELLERS),
    getReturnsReport(query),
  ]);
  const { total } = revenue;

  return (
    <>
      <PageHeader title="Izvještaji" />
      <Form
        key={`${query.from}-${query.to}-${query.group}`}
        action="/admin/izvjestaji"
        aria-label="Period izvještaja"
        className="mb-6 grid gap-4 rounded-sm border border-line bg-white p-4 sm:grid-cols-3"
      >
        <TextField id="od" name="od" type="date" label="Od" defaultValue={query.from} />
        <TextField id="do" name="do" type="date" label="Do" defaultValue={query.to} />
        <SelectField id="grupisi" name="grupisi" label="Grupiši po" defaultValue={query.group}>
          <option value="dan">Danu</option>
          <option value="mjesec">Mjesecu</option>
        </SelectField>
        <div className="sm:col-span-3">
          <Button type="submit">Prikaži</Button>
        </div>
      </Form>

      <p className="mb-4 text-sm text-muted">
        Period {formatDay(query.from)} – {formatDay(query.to)} Narudžba se računa na dan isporuke, a
        povrat na dan kada je novac vraćen.
      </p>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Promet umanjen za povrate" value={formatKM(total.net)} />
        <Stat label="Isporučenih narudžbi" value={String(total.orders)} />
        <Stat label="Vraćeno kupcima" value={formatKM(total.refunds)} />
        <Stat
          label="Odbijenih pošiljki"
          value={String(returns.refused.count)}
          hint={`Vrijednost ${formatKM(returns.refused.total)}`}
        />
      </div>

      <div className="flex flex-col gap-6">
        <Report kind="promet" query={query} empty={revenue.rows.length === 0}>
          <DataTable
            label={REPORT_KIND_LABELS.promet}
            head={[
              "Period",
              { right: "Narudžbi" },
              { right: "Artikli" },
              { right: "Dostava" },
              { right: "Povrati" },
              { right: "Ukupno" },
            ]}
          >
            {revenue.rows.map((row) => (
              <Row key={row.period}>
                <Cell nowrap>{formatDay(row.period)}</Cell>
                <Cell right>{row.orders}</Cell>
                <Cell right>{formatKM(row.goods)}</Cell>
                <Cell right>{formatKM(row.shipping)}</Cell>
                <Cell right>{formatKM(row.refunds)}</Cell>
                <Cell right className="font-semibold">
                  {formatKM(row.net)}
                </Cell>
              </Row>
            ))}
            <Row className="font-bold">
              <Cell>Ukupno</Cell>
              <Cell right>{total.orders}</Cell>
              <Cell right>{formatKM(total.goods)}</Cell>
              <Cell right>{formatKM(total.shipping)}</Cell>
              <Cell right>{formatKM(total.refunds)}</Cell>
              <Cell right>{formatKM(total.net)}</Cell>
            </Row>
          </DataTable>
        </Report>

        <div className="grid gap-6 xl:grid-cols-2">
          <Report kind="kategorije" query={query} empty={categories.length === 0}>
            <SalesTable kind="kategorije" column="Kategorija" rows={categories} />
          </Report>
          <Report kind="artikli" query={query} empty={products.length === 0}>
            <SalesTable kind="artikli" column="Artikal" rows={products} />
          </Report>
        </div>

        <Report kind="povrati" query={query} empty={returns.requests.length === 0}>
          <DataTable
            label={REPORT_KIND_LABELS.povrati}
            head={[
              "Vrsta",
              "Razlog",
              { right: "Zahtjeva" },
              { right: "Komada" },
              { right: "Vraćeno" },
            ]}
          >
            {returns.requests.map((row) => (
              <Row key={`${row.type}-${row.reason}`}>
                <Cell>{EXCHANGE_TYPE_LABELS[row.type]}</Cell>
                <Cell nowrap>{EXCHANGE_REASON_LABELS[row.reason]}</Cell>
                <Cell right>{row.count}</Cell>
                <Cell right>{row.units}</Cell>
                <Cell right>{formatKM(row.refunded)}</Cell>
              </Row>
            ))}
          </DataTable>
        </Report>
      </div>
    </>
  );
}

function Report({
  kind,
  query,
  empty,
  children,
}: {
  kind: ReportKind;
  query: ReportQuery;
  empty: boolean;
  children: ReactNode;
}) {
  return (
    <Panel
      title={REPORT_KIND_LABELS[kind]}
      action={
        <a
          href={reportExportHref(kind, query)}
          download
          className={buttonClasses({ variant: "link" })}
          aria-label={`Izvezi CSV: ${REPORT_KIND_LABELS[kind]}`}
        >
          Izvezi CSV
        </a>
      }
    >
      {empty ? <Empty>Nema podataka za ovaj period.</Empty> : children}
    </Panel>
  );
}

function SalesTable({
  kind,
  column,
  rows,
}: {
  kind: ReportKind;
  column: string;
  rows: readonly SalesRow[];
}) {
  return (
    <DataTable
      label={REPORT_KIND_LABELS[kind]}
      head={[column, { right: "Prodano" }, { right: "Vraćeno" }, { right: "Promet" }]}
    >
      {rows.map((row, i) => (
        <Row key={`${row.name}-${i}`}>
          <Cell>{row.name}</Cell>
          <Cell right>{row.sold}</Cell>
          <Cell right>{row.returned}</Cell>
          <Cell right>{formatKM(row.revenue)}</Cell>
        </Row>
      ))}
    </DataTable>
  );
}
