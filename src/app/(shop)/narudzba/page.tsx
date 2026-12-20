import type { Metadata } from "next";

import { CheckoutForm } from "@/components/checkout/checkout-form";
import { getCities } from "@/server/cities";
import { getShopSettings } from "@/server/settings";

export const metadata: Metadata = {
  title: "Narudžba",
  description: "Završite narudžbu: plaćanje pouzećem, dostava 1–3 radna dana.",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const [cities, settings] = await Promise.all([getCities(), getShopSettings()]);
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <h1 id="checkout-title" className="mb-6 font-serif text-4xl font-semibold sm:text-5xl">
        Narudžba
      </h1>
      <CheckoutForm cities={cities} kakanjFree={settings.shipping.kakanjFee === 0} />
    </div>
  );
}
