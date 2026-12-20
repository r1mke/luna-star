import { ButtonLink, StarIcon } from "@/components/ui";
import { SHOP_INFO } from "@/shared/shop-info";

export default function HomePage() {
  return (
    <section className="bg-cream">
      <div className="mx-auto flex max-w-7xl flex-col items-start px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-32">
        <StarIcon size={28} className="text-gold" />
        <h1 className="mt-6 max-w-3xl font-serif text-5xl leading-tight font-semibold text-navy sm:text-6xl lg:text-7xl">
          Vaš stil, naš izbor.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted">
          Webshop uskoro. Do tada nas posjetite u butiku ili pišite na Facebooku.
        </p>
        <ButtonLink href={`tel:${SHOP_INFO.phone.e164}`} size="lg" className="mt-10">
          Pozovite: {SHOP_INFO.phone.display}
        </ButtonLink>
      </div>
    </section>
  );
}
