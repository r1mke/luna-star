import type { Metadata } from "next";

import { CartView } from "@/components/cart/cart-view";

export const metadata: Metadata = {
  title: "Korpa",
  description: "Pregled artikala u korpi. Cijene i dostavu uvijek računa server.",
  robots: { index: false, follow: true },
};

export default function CartPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <h1 className="mb-6 font-serif text-4xl font-semibold sm:text-5xl">Korpa</h1>
      <CartView />
    </div>
  );
}
