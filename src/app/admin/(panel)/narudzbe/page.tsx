import type { Metadata } from "next";
import Form from "next/form";

import { Options, SelectField, TextField } from "@/components/admin/fields";
import { OrdersTable } from "@/components/admin/order-parts";
import { PageHeader, Pager, Panel, PanelLink } from "@/components/admin/ui";
import { Button } from "@/components/ui";
import { ORDER_STATUS_LABELS } from "@/domain/types";
import { listOrders } from "@/server/admin/orders";
import { requireAdmin } from "@/server/auth/guards";
import { LIMITS } from "@/shared/limits";
import type { RawSearchParams } from "@/shared/schemas/admin-common";
import { orderListHref, parseOrderListQuery, ZONE_LABELS } from "@/shared/schemas/admin-orders";

export const metadata: Metadata = { title: "Narudžbe" };

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requireAdmin();
  const query = parseOrderListQuery(await searchParams);
  const result = await listOrders(query);
  const filtered = orderListHref({ ...query, page: 1 }) !== "/admin/narudzbe";

  return (
    <>
      <PageHeader title="Narudžbe" />
      {/* The key resets the fields when the URL (the source of truth) changes. */}
      <Form
        key={orderListHref(query)}
        action="/admin/narudzbe"
        role="search"
        aria-label="Filteri narudžbi"
        className="mb-6 grid gap-4 rounded-sm border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <div className="sm:col-span-2">
          <TextField
            id="q"
            name="q"
            type="search"
            label="Pretraga"
            placeholder="Broj, ime, telefon ili e-mail"
            maxLength={LIMITS.ADMIN_SEARCH_MAX}
            defaultValue={query.q ?? ""}
          />
        </div>
        <SelectField id="status" name="status" label="Status" defaultValue={query.status ?? ""}>
          <option value="">Svi</option>
          <Options labels={ORDER_STATUS_LABELS} />
        </SelectField>
        <SelectField id="zona" name="zona" label="Zona" defaultValue={query.zone ?? ""}>
          <option value="">Sve</option>
          <Options labels={ZONE_LABELS} />
        </SelectField>
        <TextField id="od" name="od" type="date" label="Od" defaultValue={query.from ?? ""} />
        <TextField id="do" name="do" type="date" label="Do" defaultValue={query.to ?? ""} />
        <div className="flex items-center gap-4 sm:col-span-2 lg:col-span-6">
          <Button type="submit">Prikaži</Button>
          {filtered && <PanelLink href="/admin/narudzbe">Poništi filtere</PanelLink>}
        </div>
      </Form>

      <Panel title={`Pronađeno: ${result.total}`}>
        <OrdersTable label="Lista narudžbi" orders={result.items} />
      </Panel>
      <Pager
        page={result.page}
        pageCount={result.pageCount}
        href={(page) => orderListHref({ ...query, page })}
      />
    </>
  );
}
