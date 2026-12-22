import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";

import { env } from "@/env";
import { SITE_NAME } from "@/shared/page-metadata";

import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600"],
  display: "swap",
});

const DEFAULT_TITLE = "Mavi Star – butik odjeće Kakanj";
const DESCRIPTION =
  "Mavi Star, butik odjeće u Kaknju: ženska, muška i dječija odjeća, obuća, torbe i aksesoari. " +
  "Plaćanje pouzećem, dostava u cijeloj BiH i zamjena u roku od 14 dana.";

export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_SITE_URL),
  title: { default: DEFAULT_TITLE, template: "%s | Mavi Star Kakanj" },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    locale: "bs_BA",
    siteName: SITE_NAME,
    title: DEFAULT_TITLE,
    description: DESCRIPTION,
    url: "/",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: DEFAULT_TITLE }],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#16213a",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="bs" className={`${manrope.variable} ${cormorant.variable}`}>
      <body className="flex min-h-dvh flex-col">{children}</body>
    </html>
  );
}
