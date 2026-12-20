import type { ReactNode } from "react";
import type { Metadata } from "next";

// The admin panel must never be indexed, regardless of SITE_INDEXABLE.
export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <main className="flex-1 bg-cream">{children}</main>;
}
