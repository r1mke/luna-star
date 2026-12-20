import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { categoryHref } from "@/components/product/links";
import { ProductConfigurator } from "@/components/product/product-configurator";
import { ProductAccordions, ProductInfoBox } from "@/components/product/product-info";
import { ProductJsonLd } from "@/components/product/product-json-ld";
import { RelatedSkeleton } from "@/components/product/product-skeleton";
import { RelatedProducts } from "@/components/product/related-products";
import { getProduct, getProductMeta, getRelatedProducts } from "@/server/catalog/product";
import { getShopSettings } from "@/server/settings";
import { LIMITS } from "@/shared/limits";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Valid slug shape (lower-case words and dashes); anything else is a 404 without a query. */
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const validSlug = (slug: string) => slug.length <= LIMITS.SLUG_MAX && SLUG_PATTERN.test(slug);

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const meta = validSlug(slug) ? await getProductMeta(slug) : null;
  if (!meta) return { title: "Proizvod nije pronađen", robots: { index: false } };

  const description =
    meta.seoDescription ?? clip(meta.description || meta.name, LIMITS.SEO_DESCRIPTION_MAX);
  const url = `/proizvod/${meta.slug}`;
  return {
    title: meta.seoTitle ?? meta.name,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      title: meta.seoTitle ?? meta.name,
      description,
      images: meta.image
        ? [
            {
              url: meta.image.url,
              width: meta.image.width,
              height: meta.image.height,
              alt: meta.image.alt || meta.name,
            },
          ]
        : undefined,
    },
  };
}

export default async function ProductPage({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  if (!validSlug(slug)) notFound();

  // Prices (weekly discounts, bundle windows) depend on the request time.
  await connection();
  const now = new Date();
  const [product, settings] = await Promise.all([getProduct(slug, now), getShopSettings()]);
  if (!product) notFound();

  const boja = typeof query.boja === "string" ? query.boja : null;

  return (
    <>
      <ProductJsonLd product={product} />
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <nav aria-label="Putanja" className="text-[13px] text-muted">
          <ol className="flex flex-wrap items-center gap-x-1.5">
            <li>
              <Link href="/" className="inline-flex min-h-6 items-center hover:text-navy">
                Početna
              </Link>
            </li>
            {product.breadcrumb.map((c) => (
              <li key={c.slug} className="flex items-center gap-x-1.5">
                <span aria-hidden="true">/</span>
                <Link
                  href={categoryHref(c.slug)}
                  className="inline-flex min-h-6 items-center hover:text-navy"
                >
                  {c.name}
                </Link>
              </li>
            ))}
            <li className="flex items-center gap-x-1.5">
              <span aria-hidden="true">/</span>
              <span aria-current="page" className="text-navy">
                {product.name}
              </span>
            </li>
          </ol>
        </nav>
      </div>

      <ProductConfigurator
        product={product}
        initialColorSlug={boja}
        infoBox={<ProductInfoBox settings={settings} exchangeable={product.exchangeable} />}
      >
        <ProductAccordions
          description={product.description}
          composition={product.composition}
          care={product.care}
          settings={settings}
          exchangeable={product.exchangeable}
        />
      </ProductConfigurator>

      <Suspense fallback={<RelatedSkeleton />}>
        <Related categoryId={product.categoryId} excludeId={product.id} now={now} />
      </Suspense>
    </>
  );
}

async function Related({
  categoryId,
  excludeId,
  now,
}: {
  categoryId: string;
  excludeId: string;
  now: Date;
}) {
  const products = await getRelatedProducts(categoryId, excludeId, now);
  return <RelatedProducts products={products} />;
}
