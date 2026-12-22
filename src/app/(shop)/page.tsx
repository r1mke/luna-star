import type { Metadata } from "next";
import { connection } from "next/server";

import { JsonLd } from "@/components/json-ld";
import { HomeSections } from "@/components/shop/home-sections";
import { absoluteUrl } from "@/server/absolute-url";
import { getHomepage } from "@/server/homepage";
import { shopJsonLd } from "@/server/seo/json-ld";
import { getShopSettings } from "@/server/settings";

/** Title, description and share image come from the root layout. */
export const metadata: Metadata = { alternates: { canonical: "/" } };

/**
 * Homepage built from the admin's `HomepageSection` rows. Rendered per request:
 * section windows, discount-linked banners and prices depend on the current time.
 */
export default async function HomePage() {
  await connection();
  const [sections, { shop }] = await Promise.all([getHomepage(new Date()), getShopSettings()]);
  return (
    <>
      <JsonLd data={shopJsonLd(shop, absoluteUrl)} />
      <HomeSections sections={sections} />
    </>
  );
}
