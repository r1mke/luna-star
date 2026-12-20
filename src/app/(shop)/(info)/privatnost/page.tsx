import type { Metadata } from "next";
import Link from "next/link";

import { SHOP_INFO } from "@/shared/shop-info";

import { DraftMarker, InfoPage } from "../_components/info-page";

export const metadata: Metadata = {
  title: "Politika privatnosti",
  description: "Koje lične podatke Mavi Star prikuplja pri narudžbi, zašto i koliko dugo ih čuva.",
  alternates: { canonical: "/privatnost" },
};

export default function PrivacyPage() {
  const { address, phone } = SHOP_INFO;
  return (
    <InfoPage
      title="Politika privatnosti"
      lead="Vaše podatke koristimo samo da bismo isporučili narudžbu i bili u kontaktu s vama."
    >
      <DraftMarker />
      <h2>Ko obrađuje podatke</h2>
      <p>
        Mavi Star, {address.street}, {address.postalCode} {address.city}, telefon {phone.display}.
      </p>

      <h2>Koje podatke prikupljamo</h2>
      <ul>
        <li>Ime i prezime, e-mail, broj telefona i adresu za dostavu.</li>
        <li>Podatke o narudžbama, zamjenama i povratima.</li>
        <li>Ako napravite nalog: lozinku u zaštićenom (hashiranom) obliku i listu želja.</li>
      </ul>

      <h2>Zašto ih koristimo</h2>
      <ul>
        <li>Da bismo potvrdili, poslali i naplatili narudžbu.</li>
        <li>Da bismo vas obavijestili o statusu narudžbe ili zamjene.</li>
        <li>Da bismo ispunili zakonske obaveze (npr. knjigovodstvo).</li>
      </ul>
      <p>Ne šaljemo reklamne poruke bez vaše saglasnosti i ne prodajemo vaše podatke.</p>

      <h2>Kome ih dajemo</h2>
      <p>
        Kurirskoj službi dajemo samo ono što je potrebno za dostavu (ime, adresa, telefon, iznos
        pouzeća). Pružaoci tehničkih usluga (hosting, slanje e-mailova) podatke obrađuju samo po
        našem nalogu.
      </p>

      <h2>Koliko dugo ih čuvamo</h2>
      <p>
        Podatke o narudžbama čuvamo onoliko koliko propisuju zakoni o računovodstvu i zaštiti
        potrošača. Nalog možete zatvoriti kad god želite.
      </p>

      <h2>Kolačići</h2>
      <p>Koristimo samo kolačiće potrebne za rad stranice (korpa, prijava, potvrda narudžbe).</p>

      <h2>Vaša prava</h2>
      <p>
        Možete tražiti uvid u svoje podatke, njihovu ispravku ili brisanje. Javite nam se preko
        stranice <Link href="/kontakt">Kontakt</Link>.
      </p>
    </InfoPage>
  );
}
