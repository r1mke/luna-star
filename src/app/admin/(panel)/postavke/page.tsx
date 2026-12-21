import type { Metadata } from "next";

import { SettingsForm } from "@/components/admin/settings-form";
import { PageHeader } from "@/components/admin/ui";
import { getSettingsForEdit } from "@/server/admin/settings";
import { requireAdmin } from "@/server/auth/guards";
import { kmInputValue } from "@/shared/money-input";

export const metadata: Metadata = { title: "Postavke" };

export default async function SettingsPage() {
  await requireAdmin({ role: "OWNER" });
  const { shipping, shop, ...rest } = await getSettingsForEdit();
  return (
    <>
      <PageHeader title="Postavke" />
      <SettingsForm
        values={{
          kakanjFee: kmInputValue(shipping.kakanjFee),
          bihFee: kmInputValue(shipping.bihFee),
          freeShippingThreshold:
            shipping.freeShippingThreshold === null
              ? ""
              : kmInputValue(shipping.freeShippingThreshold),
          courierName: shipping.courierName,
          trackingUrl: shipping.trackingUrl,
          stockLowThreshold: String(rest.stockLowThreshold),
          exchangeWindowDays: String(rest.exchangeWindowDays),
          shopName: shop.name,
          shopStreet: shop.street,
          shopPostalCode: shop.postalCode,
          shopCity: shop.city,
          shopPhone: shop.phone,
          shopHours: shop.hours,
          adminEmail: rest.adminNotificationEmail,
        }}
      />
    </>
  );
}
