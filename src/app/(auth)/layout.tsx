import type { ReactNode } from "react";

import { SiteFooter } from "@/components/shop/site-footer";
import { SiteHeader } from "@/components/shop/site-header";

/** Customer auth pages: shop chrome around a centered card. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="sadrzaj" className="flex-1 bg-cream">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
