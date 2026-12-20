import type { Metadata } from "next";

import { ButtonLink } from "@/components/ui";
import { getShopSettings } from "@/server/settings";
import { normalizeBaPhone } from "@/shared/schemas/common";
import { SHOP_INFO } from "@/shared/shop-info";

import { InfoPage } from "../_components/info-page";

export const metadata: Metadata = {
  title: "Kontakt",
  description:
    "Butik Mavi Star, Branilaca bb, Sunce 2, 72240 Kakanj. Telefon 062 888 929, radno vrijeme pon–sub 09–19 h.",
  alternates: { canonical: "/kontakt" },
};

const FACEBOOK_URL = "https://www.facebook.com/p/MaviStar-61585275013484/";
/** Kakanj town centre; OpenStreetMap needs no API key. */
const MAP = { lat: 44.1297, lon: 18.0886, bbox: "18.0736,44.1227,18.1036,44.1367" };

export default async function ContactPage() {
  const { shop } = await getShopSettings();
  const tel = normalizeBaPhone(shop.phone) ?? SHOP_INFO.phone.e164;
  const mapEmbed = `https://www.openstreetmap.org/export/embed.html?bbox=${MAP.bbox}&layer=mapnik&marker=${MAP.lat}%2C${MAP.lon}`;
  const mapLink = `https://www.openstreetmap.org/?mlat=${MAP.lat}&mlon=${MAP.lon}#map=16/${MAP.lat}/${MAP.lon}`;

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
            <ButtonLink
              href={FACEBOOK_URL}
              variant="outline"
              target="_blank"
              rel="noopener noreferrer"
              className="no-underline!"
            >
              Facebook stranica
            </ButtonLink>
          </div>
        </section>
      </div>

      <h2>Kako do nas</h2>
      <p>Nalazimo se u novim zgradama ispod zgrade Elektroprivrede, naselje Sunce 2.</p>
      <div className="mt-4 aspect-[4/3] w-full overflow-hidden border border-line sm:aspect-video">
        <iframe
          title="Karta: Mavi Star, Kakanj"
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
