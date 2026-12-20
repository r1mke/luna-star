import type { ReactNode } from "react";
import { PromoBar } from "@/components/shop/promo-bar";
import { SiteFooter } from "@/components/shop/site-footer";
import { SiteHeader } from "@/components/shop/site-header";

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PromoBar />
      <SiteHeader />
      <main id="sadrzaj" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
