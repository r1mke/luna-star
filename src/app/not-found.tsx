import type { Metadata } from "next";

import { PromoBar } from "@/components/shop/promo-bar";
import { SiteFooter } from "@/components/shop/site-footer";
import { SiteHeader } from "@/components/shop/site-header";
import { ButtonLink, StarIcon } from "@/components/ui";

export const metadata: Metadata = {
  title: "Stranica nije pronađena",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <>
      <PromoBar />
      <SiteHeader />
      <main className="flex-1">
        <section className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
          <StarIcon size={28} className="text-gold" />
          <p className="mt-4 text-sm font-semibold tracking-widest text-muted">404</p>
          <h1 className="mt-2 font-serif text-4xl font-semibold text-navy sm:text-5xl">
            Stranica nije pronađena
          </h1>
          <p className="mt-4 text-muted">Stranica koju tražite ne postoji ili je premještena.</p>
          <ButtonLink href="/" className="mt-8">
            Nazad na početnu
          </ButtonLink>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
