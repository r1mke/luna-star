import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AddressForm } from "@/components/account/address-form";
import { BackLink, PageTitle } from "@/components/account/parts";
import { getAddress } from "@/server/account/addresses";
import { requireUser } from "@/server/auth/guards";
import { getCities } from "@/server/cities";
import { getShopSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Uredi adresu" };

type Props = { params: Promise<{ id: string }> };

export default async function EditAddressPage({ params }: Props) {
  const { id } = await params;
  const user = await requireUser({ returnTo: `/moj-nalog/adrese/${encodeURIComponent(id)}` });
  const [address, cities, settings] = await Promise.all([
    getAddress(user.id, id),
    getCities(),
    getShopSettings(),
  ]);
  if (!address) notFound();
  return (
    <>
      <BackLink href="/moj-nalog/adrese">Moje adrese</BackLink>
      <PageTitle>Uredi adresu</PageTitle>
      <AddressForm
        key={JSON.stringify(address)}
        id={address.id}
        defaults={{
          fullName: address.fullName,
          phone: address.phone,
          street: address.street,
          cityId: address.city.id,
          note: address.note ?? "",
          isDefault: address.isDefault,
        }}
        cities={cities}
        kakanjFree={settings.shipping.kakanjFee === 0}
        lockDefault={address.isDefault}
      />
    </>
  );
}
