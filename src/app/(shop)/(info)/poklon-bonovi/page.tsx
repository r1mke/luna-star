import Link from "next/link";

import { getShopSettings } from "@/server/settings";
import { pageMetadata } from "@/shared/page-metadata";

import { InfoPage } from "../_components/info-page";

export const metadata = pageMetadata({
  title: "Poklon bonovi",
  description:
    "Poklon bon Mavi Star je idealan poklon. Kupuje se u butiku u Kaknju, a iznos birate sami.",
  path: "/poklon-bonovi",
});

export default async function GiftCardsPage() {
  const { shop } = await getShopSettings();
  return (
    <InfoPage
      title="Poklon bonovi"
      lead="Niste sigurni šta pokloniti? Poklonite izbor uz poklon bon Mavi Star."
    >
      <h2>Kako kupiti poklon bon</h2>
      <p>
        Poklon bonove za sada prodajemo <strong>samo u butiku</strong>: {shop.street},{" "}
        {shop.postalCode} {shop.city} ({shop.hours}). Iznos bona birate sami.
      </p>

      <h2>Kako ga iskoristiti</h2>
      <ul>
        <li>Bon se koristi za kupovinu u butiku.</li>
        <li>Rok važenja i uslovi su navedeni na samom bonu.</li>
      </ul>
      <p>Online kupovina i korištenje poklon bonova u webshopu dolaze uskoro.</p>

      <p>
        Pitanja? Pogledajte stranicu <Link href="/kontakt">Kontakt</Link> ili nas nazovite na{" "}
        {shop.phone}.
      </p>
    </InfoPage>
  );
}
