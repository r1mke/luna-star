import { connection } from "next/server";

import { HomeSections } from "@/components/shop/home-sections";
import { getHomepage } from "@/server/homepage";

/**
 * Homepage built from the admin's `HomepageSection` rows. Rendered per request:
 * section windows, discount-linked banners and prices depend on the current time.
 */
export default async function HomePage() {
  await connection();
  const sections = await getHomepage(new Date());
  return <HomeSections sections={sections} />;
}
