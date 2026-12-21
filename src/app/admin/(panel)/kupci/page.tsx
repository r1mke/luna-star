import type { Metadata } from "next";
import Form from "next/form";

import { Options, SelectField, TextField } from "@/components/admin/fields";
import {
  Cell,
  DataTable,
  Empty,
  PageHeader,
  Pager,
  Panel,
  PanelLink,
  Pill,
  Row,
  RowLink,
} from "@/components/admin/ui";
import { Button } from "@/components/ui";
import { listCustomers } from "@/server/admin/customers";
import { requireAdmin } from "@/server/auth/guards";
import { formatDate } from "@/shared/format-date";
import { LIMITS } from "@/shared/limits";
import type { RawSearchParams } from "@/shared/schemas/admin-common";
import {
  CUSTOMER_FILTER_LABELS,
  customerListHref,
  parseCustomerListQuery,
} from "@/shared/schemas/admin-customers";

export const metadata: Metadata = { title: "Kupci" };

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requireAdmin();
  const query = parseCustomerListQuery(await searchParams);
  const result = await listCustomers(query);
  const filtered = customerListHref({ ...query, page: 1 }) !== "/admin/kupci";

  return (
    <>
      <PageHeader title="Kupci" />
      <Form
        key={customerListHref(query)}
        action="/admin/kupci"
        role="search"
        aria-label="Filteri kupaca"
        className="mb-6 grid gap-4 rounded-sm border border-line bg-white p-4 sm:grid-cols-3"
      >
        <div className="sm:col-span-2">
          <TextField
            id="q"
            name="q"
            type="search"
            label="Pretraga"
            placeholder="Ime, telefon ili e-mail"
            maxLength={LIMITS.ADMIN_SEARCH_MAX}
            defaultValue={query.q ?? ""}
          />
        </div>
        <SelectField id="prikaz" name="prikaz" label="Prikaz" defaultValue={query.filter ?? ""}>
          <option value="">Svi kupci</option>
          <Options labels={CUSTOMER_FILTER_LABELS} />
        </SelectField>
        <div className="flex items-center gap-4 sm:col-span-3">
          <Button type="submit">Prikaži</Button>
          {filtered && <PanelLink href="/admin/kupci">Poništi filtere</PanelLink>}
        </div>
      </Form>

      <Panel title={`Pronađeno: ${result.total}`}>
        <p className="mb-3 text-sm text-muted">
          Ovdje su kupci s nalogom. Kupce bez naloga pronađite pretragom u narudžbama.
        </p>
        {result.items.length === 0 ? (
          <Empty>Nema kupaca.</Empty>
        ) : (
          <DataTable
            label="Lista kupaca"
            head={["Kupac", "E-mail", "Telefon", "Od", { right: "Narudžbi" }, "Oznake"]}
          >
            {result.items.map((user) => (
              <Row key={user.id}>
                <Cell>
                  <RowLink href={`/admin/kupci/${user.id}`}>{user.name ?? user.email}</RowLink>
                </Cell>
                <Cell nowrap>{user.email}</Cell>
                <Cell nowrap>{user.phone ?? "–"}</Cell>
                <Cell nowrap>{formatDate(user.createdAt)}</Cell>
                <Cell right>{user._count.orders}</Cell>
                <Cell>
                  <span className="flex flex-wrap gap-1">
                    {user.role !== "CUSTOMER" && <Pill tone="active">Osoblje</Pill>}
                    {user.isFlagged && <Pill tone="bad">Označen</Pill>}
                    {user.isBlocked && <Pill tone="bad">Blokiran</Pill>}
                  </span>
                </Cell>
              </Row>
            ))}
          </DataTable>
        )}
      </Panel>
      <Pager
        page={result.page}
        pageCount={result.pageCount}
        href={(page) => customerListHref({ ...query, page })}
      />
    </>
  );
}
