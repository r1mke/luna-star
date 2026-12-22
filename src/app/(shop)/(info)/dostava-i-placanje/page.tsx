import Link from "next/link";

import { getShopSettings } from "@/server/settings";
import { formatKM } from "@/shared/format";
import { pageMetadata } from "@/shared/page-metadata";

import { InfoPage } from "../_components/info-page";

export const metadata = pageMetadata({
  title: "Dostava i plaćanje",
  description:
    "Dostava na kućnu adresu u cijeloj BiH za 1–3 radna dana, besplatno u Kaknju. Plaćanje pouzećem, gotovinom kuriru.",
  path: "/dostava-i-placanje",
});

export default async function ShippingPage() {
  const { shipping } = await getShopSettings();
  const kakanj = shipping.kakanjFee === 0 ? "besplatna" : formatKM(shipping.kakanjFee);

  return (
    <InfoPage
      title="Dostava i plaćanje"
      lead="Naručite online, a platite tek kada paket stigne na vašu adresu."
    >
      <h2>Cijena dostave</h2>
      <ul>
        <li>
          <strong>Kakanj</strong>: dostava je {kakanj}. Paket donosimo sami, direktno iz butika.
        </li>
        <li>
          <strong>Ostatak Bosne i Hercegovine</strong>: {formatKM(shipping.bihFee)} po narudžbi,
          brzom poštom ({shipping.courierName}).
        </li>
        {shipping.freeShippingThreshold !== null && (
          <li>
            Za narudžbe od {formatKM(shipping.freeShippingThreshold)} dostava je besplatna u cijeloj
            BiH.
          </li>
        )}
      </ul>
      <p>
        Cijenu dostave određuje grad koji odaberete pri narudžbi i vidite je prije potvrde narudžbe.
      </p>

      <h2>Rok isporuke</h2>
      <p>
        Paket stiže za <strong>1–3 radna dana</strong> od potvrde narudžbe. Prije slanja vas
        nazovemo da potvrdimo narudžbu i adresu, zato upišite broj telefona na kojem ste dostupni.
      </p>

      <h2>Plaćanje pouzećem</h2>
      <p>
        Plaćate <strong>gotovinom kuriru</strong> pri preuzimanju paketa. Online plaćanje karticom
        trenutno nije dostupno, a za narudžbu ne trebate ništa platiti unaprijed.
      </p>

      <h2>Kako naručiti</h2>
      <ol>
        <li>Odaberite boju i veličinu i dodajte artikal u korpu.</li>
        <li>U korpi provjerite artikle i kliknite „Nastavi na narudžbu”.</li>
        <li>Upišite ime, e-mail, telefon i adresu, odaberite grad i potvrdite narudžbu.</li>
        <li>Nazovemo vas radi potvrde, a paket stiže za 1–3 radna dana.</li>
      </ol>

      <h2>Pitanja</h2>
      <p>
        Za sve o dostavi i narudžbama nazovite nas ili svratite u butik, kontakt je na stranici{" "}
        <Link href="/kontakt">Kontakt</Link>. O zamjeni pročitajte na stranici{" "}
        <Link href="/zamjena-i-povrat">Zamjena i povrat</Link>.
      </p>
    </InfoPage>
  );
}
