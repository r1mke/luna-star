import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";

import { AccountNav, AccountNavLinks } from "@/components/account/nav";

export const metadata: Metadata = {
  title: "Moj nalog",
  robots: { index: false, follow: false },
};

/** Account frame. Not a guard: every page and action calls requireUser() itself. */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto grid max-w-7xl items-start gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[220px_1fr] lg:gap-12 lg:px-8 lg:py-12">
      <Suspense fallback={<AccountNavLinks pathname={null} />}>
        <AccountNav />
      </Suspense>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
