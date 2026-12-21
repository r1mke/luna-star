import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CustomerBlockForm, CustomerFlagForm } from "@/components/admin/customer-forms";
import { OrderLinks, StatsFacts } from "@/components/admin/order-parts";
import {
  Cell,
  DataTable,
  Empty,
  ExchangeStatusPill,
  Facts,
  PageHeader,
  Panel,
  PanelLink,
  Pill,
  Row,
  RowLink,
} from "@/components/admin/ui";
import { moderationDenial } from "@/domain/customers";
import { EXCHANGE_REASON_LABELS, EXCHANGE_TYPE_LABELS } from "@/domain/types";
import { getCustomerDetail } from "@/server/admin/customers";
import { requireAdmin } from "@/server/auth/guards";
import { formatDateTime } from "@/shared/format-date";
import { orderListHref } from "@/shared/schemas/admin-orders";

export const metadata: Metadata = { title: "Kupac" };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireAdmin();
  const { id } = await params;
  const detail = await getCustomerDetail(id);
  if (!detail) notFound();
  const { user, history, requests } = detail;
  // Only hides the forms; the service checks the same rule.
  const denial = moderationDenial(actor, user);

  return (
    <>
      <PageHeader
        title={user.name ?? user.email}
        back={{ href: "/admin/kupci", label: "Kupci" }}
        badge={
          <>
            {user.role !== "CUSTOMER" && <Pill tone="active">Osoblje</Pill>}
            {user.isFlagged && <Pill tone="bad">Označen</Pill>}
            {user.isBlocked && <Pill tone="bad">Blokiran</Pill>}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Kontakt">
            <Facts
              items={[
                [
                  "E-mail",
                  <a
                    key="email"
                    href={`mailto:${user.email}`}
                    className="inline-flex min-h-11 items-center break-all underline underline-offset-4"
                  >
                    {user.email}
                  </a>,
                ],
                ["E-mail potvrđen", user.emailVerified ? "da" : "ne"],
                [
                  "Telefon",
                  user.phone ? (
                    <a
                      key="phone"
                      href={`tel:${user.phone}`}
                      className="inline-flex min-h-11 items-center underline underline-offset-4"
                    >
                      {user.phone}
                    </a>
                  ) : (
                    "–"
                  ),
                ],
                ...user.addresses.map(
                  (address, i) =>
                    [
                      user.addresses.length > 1 ? `Adresa ${i + 1}` : "Adresa",
                      `${address.fullName}, ${address.street}, ${address.city.postalCode} ${address.city.name}, ${address.phone}`,
                    ] as const,
                ),
              ]}
            />
          </Panel>
          <Panel
            title="Posljednje narudžbe"
            action={
              history.orders.length > 0 && (
                <PanelLink href={orderListHref({ q: user.email })}>Sve narudžbe</PanelLink>
              )
            }
          >
            {history.orders.length === 0 ? (
              <Empty>Kupac još nema narudžbi.</Empty>
            ) : (
              <OrderLinks orders={history.orders} />
            )}
          </Panel>
          <Panel title="Zamjene i povrati">
            {requests.length === 0 ? (
              <Empty>Nema zahtjeva.</Empty>
            ) : (
              <DataTable label="Zahtjevi kupca" head={["Zahtjev", "Datum", "Razlog", "Status"]}>
                {requests.map((request) => (
                  <Row key={request.id}>
                    <Cell>
                      <RowLink href={`/admin/zamjene/${request.id}`}>
                        {EXCHANGE_TYPE_LABELS[request.type]} · {request.order.number}
                      </RowLink>
                    </Cell>
                    <Cell nowrap>{formatDateTime(request.createdAt)}</Cell>
                    <Cell nowrap>{EXCHANGE_REASON_LABELS[request.reason]}</Cell>
                    <Cell>
                      <ExchangeStatusPill status={request.status} />
                    </Cell>
                  </Row>
                ))}
              </DataTable>
            )}
          </Panel>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Statistika">
            <StatsFacts history={history} customerSince={user.createdAt} />
          </Panel>
          {denial ? (
            <Panel title="Oznaka i pristup">
              <p className="text-sm text-muted">
                {denial === "SELF"
                  ? "Ovo je vaš nalog. Ne možete ga označiti ni blokirati."
                  : "Naloge osoblja može mijenjati samo vlasnik."}
              </p>
            </Panel>
          ) : (
            <>
              <Panel title="Oznaka kupca">
                {user.isFlagged && (
                  <p className="mb-3 border-l-4 border-sale bg-[#FBEFEE] px-3 py-2 text-sm break-words text-sale">
                    {user.flaggedReason ?? "Bez razloga"}
                  </p>
                )}
                <CustomerFlagForm userId={user.id} flagged={user.isFlagged} />
              </Panel>
              <Panel title="Pristup nalogu">
                <CustomerBlockForm userId={user.id} blocked={user.isBlocked} />
              </Panel>
            </>
          )}
        </div>
      </div>
    </>
  );
}
