/**
 * Pure schema.org builders. `url` turns a path into an absolute address.
 * `brand` is always "Luna Star" (CLAUDE.md rule 8); prices are what the
 * customer pays right now.
 */
import type { ProductView } from "@/server/catalog/product-view";
import type { ShopSettings } from "@/server/settings-parse";
import { normalizeBaPhone } from "@/shared/schemas/common";
import { SITE_NAME } from "@/shared/page-metadata";

import { parseOpeningHours } from "./opening-hours";

type ToUrl = (path: string) => string;

/** Size label of products sold in one size. */
export const ONE_SIZE = "UNI";
export const schemaPrice = (feninga: number) => (feninga / 100).toFixed(2);

export function breadcrumbJsonLd(items: readonly { name: string; path: string }[], url: ToUrl) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Početna", path: "/" }, ...items].map(({ name, path }, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: url(path),
    })),
  };
}

export function shopJsonLd(shop: ShopSettings["shop"], url: ToUrl) {
  const home = url("/");
  const hours = parseOpeningHours(shop.hours);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ClothingStore",
        "@id": `${home}#butik`,
        name: shop.name,
        url: home,
        image: url("/og.jpg"),
        logo: url("/brand/logo.png"),
        telephone: normalizeBaPhone(shop.phone) ?? shop.phone,
        address: {
          "@type": "PostalAddress",
          streetAddress: shop.street,
          postalCode: shop.postalCode,
          addressLocality: shop.city,
          addressCountry: "BA",
        },
        currenciesAccepted: "BAM",
        ...(hours && {
          openingHoursSpecification: {
            "@type": "OpeningHoursSpecification",
            dayOfWeek: hours.days,
            opens: hours.opens,
            closes: hours.closes,
          },
        }),
      },
      {
        "@type": "WebSite",
        "@id": `${home}#sajt`,
        name: SITE_NAME,
        url: home,
        inLanguage: "bs",
        publisher: { "@id": `${home}#butik` },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${url("/pretraga")}?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };
}

export function productJsonLd(product: ProductView, settings: ShopSettings, url: ToUrl) {
  const page = url(`/proizvod/${product.slug}`);
  const colors = new Map(product.colors.map((c) => [c.id, c]));
  const photos = (colorId?: string) => {
    const from = colorId ? product.colors.filter((c) => c.id === colorId) : product.colors;
    const urls = from.flatMap((c) => c.images.filter((i) => !i.isVideo).map((i) => url(i.url)));
    return [...new Set(urls)];
  };
  const terms = {
    shippingDetails: {
      "@type": "OfferShippingDetails",
      shippingRate: {
        "@type": "MonetaryAmount",
        value: schemaPrice(settings.shipping.bihFee),
        currency: "BAM",
      },
      shippingDestination: { "@type": "DefinedRegion", addressCountry: "BA" },
    },
    // Hygiene items have no general right to return.
    ...(product.exchangeable && {
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "BA",
        returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: settings.exchangeWindowDays,
        returnMethod: "https://schema.org/ReturnByMail",
        returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
      },
    }),
  };

  const variants = product.variants.map((v) => {
    const color = colors.get(v.colorId);
    const size = v.sizeLabel === ONE_SIZE ? null : v.sizeLabel;
    return {
      "@type": "Product",
      sku: v.sku,
      name: [product.name, color?.name, size].filter(Boolean).join(", "),
      image: photos(v.colorId),
      ...(color && { color: color.name }),
      ...(size && { size }),
      offers: {
        "@type": "Offer",
        url: color ? `${page}?boja=${color.slug}` : page,
        priceCurrency: "BAM",
        price: schemaPrice(v.finalPrice),
        availability: `https://schema.org/${v.stock > 0 ? "InStock" : "OutOfStock"}`,
        itemCondition: "https://schema.org/NewCondition",
        ...terms,
      },
    };
  });

  const base = {
    name: product.name,
    description: product.description || product.name,
    url: page,
    brand: { "@type": "Brand", name: SITE_NAME },
  };
  if (variants.length === 1) return { "@context": "https://schema.org", ...variants[0], ...base };
  return {
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    ...base,
    productGroupID: product.id,
    image: photos(),
    variesBy: ["https://schema.org/color", "https://schema.org/size"],
    hasVariant: variants,
  };
}
