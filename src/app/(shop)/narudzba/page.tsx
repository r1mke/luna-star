import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";

import { CheckoutForm, CheckoutSkeleton } from "@/components/checkout/checkout-form";
import { getCheckoutPrefill, type CheckoutPrefill } from "@/server/account/profile";
import { getCurrentUser } from "@/server/auth/guards";
import { getCities } from "@/server/cities";
import { getShopSettings } from "@/server/settings";

export const metadata: Metadata = {
  title: "Narudžba",
  description: "Završite narudžbu: plaćanje pouzećem, dostava 1–3 radna dana.",
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <h1 id="checkout-title" className="mb-6 font-serif text-4xl font-semibold sm:text-5xl">
        Narudžba
      </h1>
      <Suspense fallback={<CheckoutSkeleton />}>
        <Checkout />
      </Suspense>
    </div>
  );
}

async function Checkout() {
  const [cities, settings, prefill] = await Promise.all([
    getCities(),
    getShopSettings(),
    loadPrefill(),
  ]);
  return (
    <CheckoutForm
      // Signing in or out starts a fresh form instead of keeping the old customer's data.
      key={prefill?.email ?? "guest"}
      cities={cities}
      kakanjFree={settings.shipping.kakanjFee === 0}
      prefill={prefill}
    />
  );
}

/** Saved data of the signed-in customer; null for guests. Never blocks the checkout. */
async function loadPrefill(): Promise<CheckoutPrefill | null> {
  try {
    const user = await getCurrentUser();
    return user && (await getCheckoutPrefill(user.id));
  } catch (error) {
    unstable_rethrow(error);
    console.error("checkout prefill failed:", error instanceof Error ? error.name : typeof error);
    return null;
  }
}
