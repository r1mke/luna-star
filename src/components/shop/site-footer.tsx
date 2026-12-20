import { ButtonLink, StarIcon } from "@/components/ui";
import { SHOP_INFO } from "@/shared/shop-info";

export function SiteFooter() {
  const { address, openingHours, phone } = SHOP_INFO;
  return (
    <footer className="mt-auto bg-cream">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-3 lg:px-8">
        <div>
          <p className="flex items-center gap-2 font-serif text-2xl font-semibold text-navy">
            Mavi Star <StarIcon size={14} className="text-gold" />
          </p>
          <p className="mt-2 text-sm text-muted">Butik odjeće, obuće i aksesoara u Kaknju.</p>
        </div>

        <div>
          <h2 className="text-sm font-bold tracking-wide text-navy uppercase">Butik</h2>
          <address className="mt-3 text-sm leading-relaxed text-muted not-italic">
            {address.street}
            <br />
            {address.postalCode} {address.city}
          </address>
          <p className="mt-2 text-sm text-muted">{openingHours}</p>
        </div>

        <div>
          <h2 className="text-sm font-bold tracking-wide text-navy uppercase">Kontakt</h2>
          <ButtonLink
            href={`tel:${phone.e164}`}
            variant="outline"
            className="mt-3"
            aria-label={`Pozovite nas: ${phone.display}`}
          >
            {phone.display}
          </ButtonLink>
        </div>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-7xl px-4 py-4 text-xs text-muted sm:px-6 lg:px-8">
          © Mavi Star Kakanj
        </p>
      </div>
    </footer>
  );
}
