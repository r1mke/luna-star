import Link from "next/link";

import { getShopSettings } from "@/server/settings";
import { pageMetadata } from "@/shared/page-metadata";

import { DraftMarker, InfoPage } from "../_components/info-page";

export const metadata = pageMetadata({
  title: "Zamjena i povrat",
  description:
    "Zamjena artikla u roku od 14 dana od prijema pošiljke: uslovi, artikli koji se ne mijenjaju i troškovi dostave.",
  path: "/zamjena-i-povrat",
});

export default async function ExchangePage() {
  const { exchangeWindowDays: days } = await getShopSettings();

  return (
    <InfoPage
      title="Zamjena i povrat"
      lead={`Veličina ne odgovara? Artikal možete zamijeniti u roku od ${days} dana od prijema pošiljke.`}
    >
      <DraftMarker />
      <h2>Rok za zamjenu</h2>
      <p>
        Zahtjev za zamjenu pošaljite u roku od <strong>{days} dana</strong> od dana kada ste
        preuzeli pošiljku.
      </p>

      <h2>Uslovi</h2>
      <ul>
        <li>Artikal je nenošen i neopran.</li>
        <li>Na artiklu su originalne etikete.</li>
        <li>Artikal je u originalnom pakovanju.</li>
        <li>Sniženi artikli mogu se zamijeniti za drugu veličinu istog artikla.</li>
      </ul>

      <h2>Artikli koji se ne mijenjaju</h2>
      <p>
        Iz higijenskih razloga ne mijenjamo <strong>donji veš, kupaće kostime i čarape</strong>,
        osim ako su stigli oštećeni ili smo poslali pogrešan artikal. U tom slučaju zahtjev
        pošaljite iz svog naloga i odaberite razlog „Oštećeno” ili „Pogrešan artikal”.
      </p>

      <h2>Troškovi dostave</h2>
      <ul>
        <li>
          Kod zamjene zbog veličine ili ako vam se artikal ne sviđa, trošak dostave snosi kupac.
        </li>
        <li>Ako smo poslali pogrešan ili oštećen artikal, sve troškove dostave snosi Luna Star.</li>
      </ul>

      <h2>Kako zatražiti zamjenu</h2>
      <ol>
        <li>
          Prijavite se u svoj nalog, otvorite „Moje narudžbe” i kod isporučene narudžbe odaberite
          „Zatraži zamjenu”.
        </li>
        <li>Odaberite artikal, razlog i novu veličinu ili boju.</li>
        <li>
          Kada odobrimo zahtjev, javljamo vam se e-mailom. Kurir donosi novi artikal i preuzima
          stari.
        </li>
      </ol>
      <p>
        Nemate nalog? Nazovite nas ili svratite u butik, podaci su na stranici{" "}
        <Link href="/kontakt">Kontakt</Link>.
      </p>

      <h2>Odustanak od kupovine</h2>
      <p>
        Zakon o zaštiti potrošača u Bosni i Hercegovini kod prodaje na daljinu daje kupcu pravo da
        odustane od kupovine u roku od 14 dana, bez navođenja razloga. U tom slučaju vratite artikal
        u istom stanju kao kod zamjene, a novac vam vraćamo nakon što artikal stigne u butik.
      </p>
    </InfoPage>
  );
}
