import type { Metadata } from "next";

import { AddressActions } from "@/components/account/address-actions";
import { EmptyState, PageTitle } from "@/components/account/parts";
import { Badge, ButtonLink } from "@/components/ui";
import { listAddresses } from "@/server/account/addresses";
import { requireUser } from "@/server/auth/guards";
import { LIMITS } from "@/shared/limits";

export const metadata: Metadata = { title: "Moje adrese" };

export default async function AddressesPage() {
  const user = await requireUser({ returnTo: "/moj-nalog/adrese" });
  const addresses = await listAddresses(user.id);
  const add = <ButtonLink href="/moj-nalog/adrese/nova">Dodaj adresu</ButtonLink>;
  return (
    <>
      <PageTitle intro="Glavnu adresu automatski popunjavamo pri narudžbi.">Moje adrese</PageTitle>
      {addresses.length === 0 ? (
        <EmptyState action={add}>Još nemate sačuvanih adresa.</EmptyState>
      ) : (
        <>
          <ul className="mb-6 grid gap-4 md:grid-cols-2">
            {addresses.map((a) => (
              <li
                key={a.id}
                className="flex flex-col justify-between border border-line p-4"
                data-testid="address"
              >
                <address className="leading-relaxed break-words not-italic">
                  <span className="flex flex-wrap items-center gap-2 font-bold">
                    {a.fullName}
                    {a.isDefault && <Badge>Glavna</Badge>}
                  </span>
                  {a.street}
                  <br />
                  {a.city.postalCode} {a.city.name}
                  <br />
                  {a.phone}
                  {a.note && <span className="block text-sm text-muted">{a.note}</span>}
                </address>
                <AddressActions id={a.id} isDefault={a.isDefault} />
              </li>
            ))}
          </ul>
          {addresses.length < LIMITS.ADDRESSES_MAX ? (
            add
          ) : (
            <p className="text-muted">Možete sačuvati najviše {LIMITS.ADDRESSES_MAX} adresa.</p>
          )}
        </>
      )}
    </>
  );
}
