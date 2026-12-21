import { ButtonLink } from "@/components/ui";
import { getShopSettings } from "@/server/settings";
import { normalizeBaPhone } from "@/shared/schemas/common";
import { SHOP_INFO } from "@/shared/shop-info";
import { pageMetadata } from "@/shared/page-metadata";

import { InfoPage } from "../_components/info-page";

export const metadata = pageMetadata({
  title: "Kontakt",
  description:
    "Butik Luna Star, Demo ulica 1, 72240 Kakanj. Telefon 060 000 000, radno vrijeme pon–sub 09–19 h.",
  path: "/kontakt",
});

/** Kakanj town centre, without a marker: the shop is fictional. OpenStreetMap needs no API key. */
const MAP = { lat: 44.1297, lon: 18.0886, bbox: "18.0736,44.1227,18.1036,44.1367" };

export default async function ContactPage() {
  const { shop } = await getShopSettings();
  const tel = normalizeBaPhone(shop.phone) ?? SHOP_INFO.phone.e164;
  const mapEmbed = `https://www.openstreetmap.org/export/embed.html?bbox=${MAP.bbox}&layer=mapnik`;
  const mapLink = `https://www.openstreetmap.org/#map=15/${MAP.lat}/${MAP.lon}`;

  return (
    <InfoPage title="Kontakt" lead="Svratite u butik ili nas nazovite, rado ćemo pomoći.">
      <div className="mt-8 grid gap-8 sm:grid-cols-2">
        <section aria-labelledby="kontakt-adresa">
          <h2 id="kontakt-adresa" className="mt-0!">
            Butik
          </h2>
          <address className="mt-4 leading-relaxed not-italic">
            {shop.name}
            <br />
            {shop.street}
            <br />
            {shop.postalCode} {shop.city}
          </address>
          <p>
            <strong>Radno vrijeme:</strong> {shop.hours}
          </p>
        </section>
        <section aria-labelledby="kontakt-telefon">
          <h2 id="kontakt-telefon" className="mt-0!">
            Telefon
          </h2>
          <div className="mt-4 flex flex-col items-start gap-3">
            <ButtonLink
              href={`tel:${tel}`}
              aria-label={`Pozovite nas: ${shop.phone}`}
              className="no-underline!"
            >
              {shop.phone}
            </ButtonLink>
          </div>
        </section>
      </div>

      <h2>Kako do nas</h2>
      <p>
        Luna Star je izmišljen butik napravljen za portfolio, pa su adresa i telefon primjeri. Karta
        prikazuje centar Kaknja.
      </p>
      <div className="mt-4 aspect-[4/3] w-full overflow-hidden border border-line sm:aspect-video">
        <iframe
          title="Karta: Luna Star, Kakanj"
          src={mapEmbed}
          className="size-full"
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      </div>
      <p>
        <a href={mapLink} target="_blank" rel="noopener noreferrer">
          Otvori veću kartu
        </a>
      </p>
    </InfoPage>
  );
}
