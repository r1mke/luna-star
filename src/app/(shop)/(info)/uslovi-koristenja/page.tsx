import type { Metadata } from "next";
import Link from "next/link";

import { SHOP_INFO } from "@/shared/shop-info";

import { DraftMarker, InfoPage } from "../_components/info-page";

export const metadata: Metadata = {
  title: "Uslovi korištenja",
  description: "Uslovi korištenja webshopa Mavi Star i uslovi kupovine pouzećem.",
  alternates: { canonical: "/uslovi-koristenja" },
};

export default function TermsPage() {
  const { address } = SHOP_INFO;
  return (
    <InfoPage title="Uslovi korištenja" lead="Uslovi kupovine u webshopu Mavi Star.">
      <DraftMarker />
      <h2>1. Prodavac</h2>
      <p>
        Webshop vodi butik Mavi Star, {address.street}, {address.postalCode} {address.city}, Bosna i
        Hercegovina.
      </p>

      <h2>2. Narudžba</h2>
      <p>
        Narudžba je poslana kada na stranici narudžbe potvrdite podatke. Prije slanja paketa
        narudžbu potvrđujemo telefonom. Ugovor o kupovini je zaključen kada narudžbu potvrdimo.
        Zadržavamo pravo da odbijemo narudžbu s netačnim podacima.
      </p>

      <h2>3. Cijene</h2>
      <p>
        Sve cijene su u konvertibilnim markama (KM) i uključuju PDV. Važi cijena prikazana u
        trenutku narudžbe. Cijenu dostave vidite prije potvrde narudžbe.
      </p>

      <h2>4. Plaćanje i dostava</h2>
      <p>
        Plaćanje je pouzećem, gotovinom kuriru pri preuzimanju. Rokovi i cijene dostave su na
        stranici <Link href="/dostava-i-placanje">Dostava i plaćanje</Link>.
      </p>

      <h2>5. Zamjena, povrat i reklamacije</h2>
      <p>
        Pravila zamjene i odustanka od kupovine su na stranici{" "}
        <Link href="/zamjena-i-povrat">Zamjena i povrat</Link>. Reklamacije rješavamo u skladu sa
        Zakonom o zaštiti potrošača u BiH.
      </p>

      <h2>6. Odbijanje pošiljke</h2>
      <p>
        Ako naručenu pošiljku bez opravdanog razloga ne preuzmete, možemo odbiti vaše buduće
        narudžbe pouzećem.
      </p>

      <h2>7. Fotografije i opisi</h2>
      <p>
        Trudimo se da fotografije i opisi budu tačni. Boje se na ekranu mogu malo razlikovati od
        stvarnih.
      </p>

      <h2>8. Lični podaci</h2>
      <p>
        Kako koristimo vaše podatke opisano je u{" "}
        <Link href="/privatnost">politici privatnosti</Link>.
      </p>

      <h2>9. Izmjene uslova</h2>
      <p>Uslove možemo izmijeniti. Na narudžbu se primjenjuju uslovi važeći u trenutku narudžbe.</p>
    </InfoPage>
  );
}
