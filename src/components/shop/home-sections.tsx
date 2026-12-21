import Image, { getImageProps } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { ButtonLink, Price, Skeleton, StarIcon, cn } from "@/components/ui";
import type { BundleCard, HomepageSection } from "@/server/homepage";
import type { HeroSlide } from "@/shared/schemas/homepage";

import { CashIcon, ExchangeIcon, StoreIcon, TruckIcon } from "./icons";
import { ProductGrid, ProductGridSkeleton } from "./product-grid";

const container = "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8";
const ctaPrimary = "min-h-12 px-7 text-sm tracking-[0.06em] uppercase rounded-none";

/** Art direction: a separate (optimized) mobile image when one is configured. */
function HeroImage({ slide }: { slide: HeroSlide }) {
  const common = {
    alt: slide.imageAlt ?? "",
    fill: true,
    loading: "eager" as const,
    fetchPriority: "high" as const,
  };
  const desktop = getImageProps({ ...common, src: slide.imageDesktop, sizes: "50vw" }).props;
  const mobileSrc = slide.imageMobile ?? slide.imageDesktop;
  const { srcSet: mobileSrcSet, ...img } = getImageProps({
    ...common,
    src: mobileSrc,
    sizes: "100vw",
  }).props;
  return (
    <picture>
      <source media="(min-width: 768px)" srcSet={desktop.srcSet} sizes="50vw" />
      <img {...img} srcSet={mobileSrcSet} alt={common.alt} className="object-cover" />
    </picture>
  );
}

function Hero({ slides }: { slides: HeroSlide[] }) {
  // One slide is shown; extra slides become a row of links underneath (no auto-rotating carousel).
  const [slide, ...rest] = slides;
  if (!slide) return null;
  return (
    <section className="bg-cream" aria-label="Izdvojeno">
      <div className="grid md:grid-cols-2">
        <div className="flex flex-col justify-center gap-5 px-4 py-10 sm:px-6 md:py-14 lg:py-20 lg:pr-12 lg:pl-[max(2rem,calc((100vw-80rem)/2+2rem))]">
          {slide.eyebrow && (
            <p className="text-[13px] font-bold tracking-[0.18em] text-[#7A5B22] uppercase">
              {slide.eyebrow}
            </p>
          )}
          <h1 className="font-serif text-[42px] leading-[1.02] font-medium lg:text-[64px]">
            {slide.title}
          </h1>
          {slide.subtitle && (
            <p className="max-w-md text-[17px] leading-relaxed text-[#3E4659]">{slide.subtitle}</p>
          )}
          {(slide.ctaHref || slide.secondaryCtaHref) && (
            <div className="mt-2 flex flex-wrap gap-3">
              {slide.ctaHref && (
                <ButtonLink href={slide.ctaHref} className={ctaPrimary}>
                  {slide.ctaLabel ?? "Pogledaj"}
                </ButtonLink>
              )}
              {slide.secondaryCtaHref && (
                <ButtonLink href={slide.secondaryCtaHref} variant="outline" className={ctaPrimary}>
                  {slide.secondaryCtaLabel ?? "Saznaj više"}
                </ButtonLink>
              )}
            </div>
          )}
        </div>
        <div className="relative aspect-[4/5] max-h-[640px] w-full md:aspect-auto md:min-h-[560px]">
          <HeroImage slide={slide} />
        </div>
      </div>
      {rest.length > 0 && (
        <ul className={cn(container, "flex flex-wrap gap-x-6 py-4")}>
          {rest.map((s) => (
            <li key={s.title}>
              <Link
                href={s.ctaHref ?? "/"}
                className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
              >
                {s.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SectionHeading({ title, href }: { title: string; href?: string | null }) {
  return (
    <div className="mb-7 flex flex-wrap items-baseline justify-between gap-4">
      <h2 className="font-serif text-[32px] leading-tight font-medium lg:text-[40px]">{title}</h2>
      {href && (
        <Link
          href={href}
          className="inline-flex min-h-11 items-center text-sm font-semibold underline decoration-navy underline-offset-4"
        >
          Pogledaj sve
        </Link>
      )}
    </div>
  );
}

function Categories({ section }: { section: Extract<HomepageSection, { type: "CATEGORIES" }> }) {
  return (
    <section
      className={cn(container, "pt-14 pb-6 lg:pt-18")}
      aria-label={section.title ?? "Kategorije"}
    >
      {section.title && <h2 className="sr-only">{section.title}</h2>}
      <ul className="grid gap-4 md:grid-cols-3 lg:gap-6">
        {section.featured.map((tile, i) => (
          <li key={tile.href}>
            <Link
              href={tile.href}
              className="group relative block aspect-[4/5] overflow-hidden bg-cream"
            >
              {tile.image && (
                <Image
                  src={tile.image}
                  alt=""
                  fill
                  sizes="(min-width: 768px) 33vw, 100vw"
                  loading={i === 0 ? "eager" : "lazy"}
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
                />
              )}
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-b from-transparent to-navy/75 p-7 text-white">
                <span className="block font-serif text-4xl font-medium">{tile.name}</span>
                <span className="mt-1 block text-[13px] tracking-[0.1em] uppercase">
                  Pogledaj kolekciju <span aria-hidden="true">→</span>
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {section.others.length > 0 && (
        <ul className="mt-4 grid gap-4 md:grid-cols-3 lg:mt-6 lg:gap-6">
          {section.others.map((tile) => (
            <li key={tile.href}>
              <Link
                href={tile.href}
                className="flex min-h-11 items-center justify-between gap-4 bg-cream px-7 py-6 hover:bg-line"
              >
                <span className="font-serif text-[28px] font-medium">{tile.name}</span>
                <span className="text-right text-[13px] font-semibold">
                  {tile.subtitle || "Pogledaj"} <span aria-hidden="true">→</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PromoBanner({ section }: { section: Extract<HomepageSection, { type: "PROMO_BANNER" }> }) {
  return (
    <section className={cn(container, "my-6")}>
      <div className="flex flex-wrap items-center justify-between gap-8 bg-navy px-6 py-12 text-cream sm:px-12 lg:py-14">
        <div className="flex max-w-3xl flex-col gap-2.5">
          {section.eyebrow && (
            <p className="text-[13px] font-bold tracking-[0.18em] text-[#D9BE85] uppercase">
              {section.eyebrow}
            </p>
          )}
          {section.title && (
            <h2 className="font-serif text-[34px] leading-tight font-medium text-white lg:text-[46px]">
              {section.title}
            </h2>
          )}
          <p className="text-[15px]">{section.text}</p>
        </div>
        {section.ctaHref && (
          <Link
            href={section.ctaHref}
            className="inline-flex min-h-12 items-center bg-cream px-7 text-sm font-semibold tracking-[0.06em] text-navy uppercase hover:bg-white"
          >
            {section.ctaLabel ?? "Pogledaj ponudu"}
          </Link>
        )}
      </div>
    </section>
  );
}

function BundleTile({ bundle }: { bundle: BundleCard }) {
  return (
    <article className="group relative flex flex-col gap-3">
      <div className="relative aspect-[4/5] overflow-hidden bg-cream">
        {bundle.image && (
          <Image
            src={bundle.image}
            alt=""
            fill
            sizes="(min-width: 768px) 33vw, 100vw"
            loading="lazy"
            className="object-cover"
          />
        )}
        <span className="absolute top-3 left-3 bg-sale px-2 py-1 text-[11px] leading-none font-bold tracking-[0.08em] text-white uppercase">
          Komplet
        </span>
      </div>
      <h3 className="font-serif text-2xl font-medium">
        <Link href={bundle.href} className="after:absolute after:inset-0 hover:underline">
          {bundle.name}
        </Link>
      </h3>
      <p className="text-sm text-muted">{bundle.products.map((p) => p.name).join(" + ")}</p>
      <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
        <span>Cijena kompleta:</span>
        <Price amount={bundle.price} oldAmount={bundle.separatePrice} />
      </p>
    </article>
  );
}

const TRUST_ICONS: Record<string, (p: { className?: string }) => ReactNode> = {
  truck: TruckIcon,
  cash: CashIcon,
  exchange: ExchangeIcon,
  store: StoreIcon,
};

function TrustBar({ section }: { section: Extract<HomepageSection, { type: "TRUST_BAR" }> }) {
  return (
    <section className={cn(container, "pt-12 pb-16 lg:pb-18")} aria-label="Zašto Luna Star">
      <ul className="grid grid-cols-1 gap-6 border-y border-line py-9 sm:grid-cols-2 lg:grid-cols-4">
        {section.items.map((item) => {
          const Icon = item.icon ? TRUST_ICONS[item.icon] : undefined;
          return (
            <li key={item.text} className="flex items-start gap-3.5">
              {Icon ? (
                <Icon className="shrink-0 text-navy" />
              ) : (
                <StarIcon size={22} className="shrink-0 text-gold" />
              )}
              <div>
                <p className="text-[15px] font-bold">{item.text}</p>
                {item.description && (
                  <p className="mt-1 text-sm leading-normal text-muted">{item.description}</p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function HomeSections({ sections }: { sections: HomepageSection[] }) {
  const firstGridId = sections.find((s) => s.type === "PRODUCT_GRID")?.id;
  return (
    <>
      {sections.map((section) => {
        switch (section.type) {
          case "HERO":
            return <Hero key={section.id} slides={section.slides} />;
          case "CATEGORIES":
            return <Categories key={section.id} section={section} />;
          case "PRODUCT_GRID": {
            const eager = section.id === firstGridId ? 4 : 0;
            return (
              <section key={section.id} className={cn(container, "py-12")}>
                <SectionHeading title={section.title ?? "Izdvojeno"} href={section.href} />
                <ProductGrid products={section.products} eager={eager} />
              </section>
            );
          }
          case "PROMO_BANNER":
            return <PromoBanner key={section.id} section={section} />;
          case "BUNDLES":
            return (
              <section key={section.id} className={cn(container, "py-12")}>
                <SectionHeading title={section.title ?? "Kompleti"} />
                <ul className="grid gap-6 md:grid-cols-3">
                  {section.bundles.map((bundle) => (
                    <li key={bundle.id}>
                      <BundleTile bundle={bundle} />
                    </li>
                  ))}
                </ul>
              </section>
            );
          case "TRUST_BAR":
            return <TrustBar key={section.id} section={section} />;
          default:
            return null;
        }
      })}
    </>
  );
}

/** Mirrors hero + tiles + one product grid while the homepage streams in. */
export function HomeSkeleton() {
  return (
    <div aria-busy="true" aria-label="Učitavanje">
      <div className="grid bg-cream md:grid-cols-2">
        <div className="flex flex-col gap-5 px-4 py-10 sm:px-6 md:py-14 lg:py-20 lg:pl-[max(2rem,calc((100vw-80rem)/2+2rem))]">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-12 w-full max-w-md lg:h-16" />
          <Skeleton className="h-5 w-full max-w-sm" />
          <Skeleton className="h-12 w-48" />
        </div>
        <Skeleton className="aspect-[4/5] w-full rounded-none md:aspect-auto md:min-h-[560px]" />
      </div>
      <div className={cn(container, "grid gap-4 pt-14 md:grid-cols-3 lg:gap-6")}>
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="aspect-[4/5] w-full" />
        ))}
      </div>
      <div className={cn(container, "py-12")}>
        <Skeleton className="mb-7 h-10 w-56" />
        <ProductGridSkeleton count={4} />
      </div>
    </div>
  );
}
