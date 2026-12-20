import Link from "next/link";

import { StarIcon } from "@/components/ui";
import { getMainNavigation } from "@/server/catalog/navigation";
import { getShopSettings } from "@/server/settings";
import { normalizeBaPhone } from "@/shared/schemas/common";

export const FACEBOOK_URL = "https://www.facebook.com/p/MaviStar-61585275013484/";

export const INFO_LINKS = [
  { label: "Dostava i plaćanje", href: "/dostava-i-placanje" },
  { label: "Zamjena i povrat", href: "/zamjena-i-povrat" },
  { label: "Tabela veličina", href: "/tabela-velicina" },
  { label: "Poklon bonovi", href: "/poklon-bonovi" },
  { label: "Uslovi korištenja", href: "/uslovi-koristenja" },
  { label: "Politika privatnosti", href: "/privatnost" },
  { label: "Kontakt", href: "/kontakt" },
] as const;

const heading = "mb-1 text-[13px] font-bold tracking-[0.08em] text-white uppercase";
const footerLink = "flex min-h-11 items-center text-sm text-[#D5D9E2] hover:text-white";

export async function SiteFooter() {
  const [{ shop }, nav] = await Promise.all([getShopSettings(), getMainNavigation()]);
  const tel = normalizeBaPhone(shop.phone);

  return (
    <footer className="mt-auto bg-navy text-[#D5D9E2]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8 lg:py-14">
        <div>
          <p className="flex items-center gap-1.5 font-serif text-[32px] leading-none font-semibold text-white">
            Mavi Star
            <StarIcon size={16} className="-mt-3 text-gold" />
          </p>
          <p className="mt-4 max-w-56 text-sm leading-relaxed">
            Butik odjeće, obuće i aksesoara u Kaknju.
          </p>
        </div>

        <nav aria-label="Kupovina">
          <h2 className={heading}>Kupovina</h2>
          <ul>
            {nav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={footerLink}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Informacije">
          <h2 className={heading}>Informacije</h2>
          <ul>
            {INFO_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={footerLink}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="text-sm leading-relaxed">
          <h2 className={heading}>Butik</h2>
          <address className="not-italic">
            {shop.street}
            <br />
            {shop.postalCode} {shop.city}, BiH
          </address>
          <p className="mt-2">{shop.hours}</p>
          {tel ? (
            <a
              href={`tel:${tel}`}
              aria-label={`Pozovite nas: ${shop.phone}`}
              className="flex min-h-11 items-center font-semibold text-white"
            >
              {shop.phone}
            </a>
          ) : (
            <p className="mt-2 font-semibold text-white">{shop.phone}</p>
          )}
          <a
            href={FACEBOOK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 items-center hover:text-white"
          >
            Facebook
            <span className="sr-only"> (otvara se u novom prozoru)</span>
          </a>
        </div>
      </div>
      <div className="border-t border-[#2B3654]">
        <p className="mx-auto max-w-7xl px-4 py-5 text-center text-xs text-[#A9B0C0] sm:px-6 lg:px-8">
          © Mavi Star, Kakanj
        </p>
      </div>
    </footer>
  );
}
