import type { Metadata } from "next";

import { AddressForm } from "@/components/account/address-form";
import { BackLink, PageTitle } from "@/components/account/parts";
import { listAddresses } from "@/server/account/addresses";
import { getProfile } from "@/server/account/profile";
import { requireUser } from "@/server/auth/guards";
import { getCities } from "@/server/cities";
import { getShopSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Nova adresa" };

export default async function NewAddressPage() {
  const user = await requireUser({ returnTo: "/moj-nalog/adrese/nova" });
  const [profile, addresses, cities, settings] = await Promise.all([
    getProfile(user.id),
    listAddresses(user.id),
    getCities(),
    getShopSettings(),
  ]);
  return (
    <>
      <BackLink href="/moj-nalog/adrese">Moje adrese</BackLink>
      <PageTitle>Nova adresa</PageTitle>
      <AddressForm
        key={addresses.length} // clean form after an address was added
        id={null}
        defaults={{
          fullName: profile.name ?? "",
          phone: profile.phone ?? "",
          street: "",
          cityId: "",
          note: "",
          isDefault: false,
        }}
        cities={cities}
        kakanjFree={settings.shipping.kakanjFee === 0}
        lockDefault={addresses.length === 0}
      />
    </>
  );
}
