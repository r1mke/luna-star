import { describe, expect, it } from "vitest";

import type { ProductView, VariantView } from "@/server/catalog/product-view";
import { parseShopSettings } from "@/server/settings-parse";

import { breadcrumbJsonLd, productJsonLd, shopJsonLd } from "./json-ld";
import { parseOpeningHours } from "./opening-hours";
import { audienceOf, buildProductFeed, type FeedRow } from "./product-feed";

const url = (path: string) => new URL(path, "https://mavistar.example").toString();
const settings = parseShopSettings({});

describe("parseOpeningHours", () => {
  it("reads the usual spellings", () => {
    const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
    expect(parseOpeningHours("Pon–sub: 09–19 h")).toEqual({
      days: [...weekdays, "Saturday"],
      opens: "09:00",
      closes: "19:00",
    });
    expect(parseOpeningHours("ponedjeljak - petak 8:30 - 16:00")).toEqual({
      days: weekdays,
      opens: "08:30",
      closes: "16:00",
    });
    expect(parseOpeningHours("Čet-ned 10-20h")?.days).toHaveLength(4);
  });

  it.each(["", "Po dogovoru", "Sub–pon: 09–19", "Pon–sub: 19–09", "Pon–sub: 09–14, 16–19"])(
    "gives up on %j instead of guessing",
    (text) => expect(parseOpeningHours(text)).toBeNull(),
  );
});

describe("shop and breadcrumb", () => {
  it("describes the boutique and its search", () => {
    const [store, site] = shopJsonLd(settings.shop, url)["@graph"];
    expect(store).toMatchObject({
      "@type": "ClothingStore",
      telephone: "+38762888929",
      address: { addressLocality: "Kakanj", addressCountry: "BA" },
      openingHoursSpecification: { opens: "09:00", closes: "19:00" },
    });
    expect(site).toMatchObject({ "@type": "WebSite", url: "https://mavistar.example/" });
  });

  it("starts the breadcrumb at the homepage", () => {
    const { itemListElement } = breadcrumbJsonLd([{ name: "Žene", path: "/kategorija/zene" }], url);
    expect(itemListElement.map((i) => [i.position, i.name, i.item])).toEqual([
      [1, "Početna", "https://mavistar.example/"],
      [2, "Žene", "https://mavistar.example/kategorija/zene"],
    ]);
  });
});

const variant = (over: Partial<VariantView>): VariantView => ({
  id: "v1",
  sku: "HAL-CRN-M",
  colorId: "c1",
  sizeLabel: "M",
  sizePosition: 0,
  stock: 2,
  price: 5990,
  finalPrice: 4792,
  discountLabel: "Akcija",
  percentOff: 20,
  ...over,
});
const image = (id: string, isVideo = false) => ({
  id,
  url: `/${id}.jpg`,
  alt: "",
  width: 1,
  height: 1,
  isVideo,
});
const product: ProductView = {
  id: "p1",
  slug: "haljina-lana",
  name: "Haljina Lana",
  description: "Opis",
  composition: null,
  care: null,
  seoTitle: null,
  seoDescription: null,
  categoryId: "k1",
  exchangeable: true,
  breadcrumb: [],
  sizeSystemName: "Odjeća",
  sizeGuide: null,
  colors: [
    {
      id: "c1",
      name: "Crna",
      hex: "#000000",
      slug: "crna",
      images: [image("a"), image("v", true)],
    },
  ],
  variants: [variant({}), variant({ id: "v2", sku: "HAL-CRN-L", sizeLabel: "L", stock: 0 })],
  price: 5990,
  finalPrice: 4792,
  discountLabel: null,
  percentOff: null,
  badge: null,
  lowStockThreshold: 3,
  bundles: [],
};

describe("productJsonLd", () => {
  it("lists every variant with the price paid now and its availability", () => {
    const data = productJsonLd(product, settings, url);
    expect(data).toMatchObject({
      "@type": "ProductGroup",
      productGroupID: "p1",
      brand: { name: "Mavi Star" },
      image: ["https://mavistar.example/a.jpg"],
      hasVariant: [
        {
          sku: "HAL-CRN-M",
          size: "M",
          color: "Crna",
          offers: {
            url: "https://mavistar.example/proizvod/haljina-lana?boja=crna",
            price: "47.92",
            priceCurrency: "BAM",
            availability: "https://schema.org/InStock",
            shippingDetails: { shippingRate: { value: "10.00" } },
            hasMerchantReturnPolicy: { merchantReturnDays: 14 },
          },
        },
        { offers: { availability: "https://schema.org/OutOfStock" } },
      ],
    });
  });

  it("one variant is a plain product; one size is not a size; hygiene items promise no return", () => {
    const single = { ...product, exchangeable: false, variants: [variant({ sizeLabel: "UNI" })] };
    const data = productJsonLd(single, settings, url);
    expect(data).toMatchObject({ "@type": "Product", name: "Haljina Lana", sku: "HAL-CRN-M" });
    expect(data).not.toHaveProperty("size");
    expect(JSON.stringify(data)).not.toContain("MerchantReturnPolicy");
  });
});

describe("product feed", () => {
  const row: FeedRow = {
    id: "p1",
    slug: "haljina-lana",
    name: "Haljina <Lana> & co\u0007",
    description: "",
    basePrice: 5990,
    categoryId: "k2",
    images: [
      { url: "/a.jpg", alt: "", colorId: "c1" },
      { url: "/b.jpg", alt: "", colorId: null },
      { url: "/c.jpg", alt: "", colorId: "c2" },
    ],
    variants: [
      {
        sku: "S1",
        stock: 1,
        priceOverride: null,
        color: { id: "c1", name: "Crna" },
        size: { label: "M" },
      },
      {
        sku: "S2",
        stock: 0,
        priceOverride: 7000,
        color: { id: "c1", name: "Crna" },
        size: { label: "UNI" },
      },
    ],
  };
  const feed = (over: { rows?: FeedRow[]; bannedWords?: string[]; percent?: number } = {}) =>
    buildProductFeed({
      rows: over.rows ?? [row],
      categories: [
        { id: "k1", name: "Žene", slug: "zene", parentId: null },
        { id: "k2", name: "Haljine", slug: "zene-haljine", parentId: "k1" },
      ],
      ctx: {
        bundles: [],
        ancestors: { k2: ["k2", "k1"] },
        discounts: over.percent
          ? [
              {
                id: "d",
                label: "Akcija",
                kind: "CAMPAIGN",
                valueType: "PERCENT",
                value: over.percent,
                scope: "ALL",
                categoryIds: [],
                productIds: [],
                startsAt: null,
                endsAt: null,
                weekdays: [],
                active: true,
              },
            ]
          : [],
      },
      bannedWords: over.bannedWords ?? [],
      shippingFee: 1000,
      url,
      now: new Date("2026-12-21T12:00:00Z"),
    });

  it("has one escaped item per variant with the photos of its colour", () => {
    const xml = feed();
    expect(xml.match(/<item>/g)).toHaveLength(2);
    expect(xml).toContain("<g:title>Haljina &lt;Lana&gt; &amp; co, Crna, M</g:title>");
    expect(xml).toContain("<g:image_link>https://mavistar.example/a.jpg</g:image_link>");
    expect(xml).toContain("b.jpg</g:additional_image_link>");
    expect(xml).not.toContain("c.jpg");
    expect(xml).toContain("<g:product_type>Žene &gt; Haljine</g:product_type>");
    expect(xml).toContain("<g:gender>female</g:gender>");
    expect(xml.match(/<g:size>/g)).toHaveLength(1);
    expect(xml).toContain("<g:price>70.00 BAM</g:price>");
    expect(xml).toContain("<g:availability>out_of_stock</g:availability>");
    expect(xml).not.toContain("sale_price");
  });

  it("carries the regular and the discounted price", () => {
    const xml = feed({ percent: 50 });
    expect(xml).toContain("<g:price>59.90 BAM</g:price><g:sale_price>30.00 BAM</g:sale_price>");
  });

  it("leaves out banned words and products without a photo; brand is always Mavi Star", () => {
    const branded = { ...row, id: "p2", description: "kao GUČČI" };
    const inCategory = feed({ bannedWords: ["haljine"] });
    expect(inCategory).not.toContain("<item>");
    const xml = feed({ rows: [row, branded, { ...row, images: [] }], bannedWords: ["gucci"] });
    expect(xml.match(/<item>/g)).toHaveLength(2);
    expect(xml.toLowerCase()).not.toMatch(/gu[cč]{2}i/);
    expect(new Set(xml.match(/<g:brand>.*?<\/g:brand>/g))).toEqual(
      new Set(["<g:brand>Mavi Star</g:brand>"]),
    );
  });

  it("recognises the audience from the category addresses", () => {
    expect(audienceOf(["muskarci", "muskarci-jakne"]).gender).toBe("male");
    expect(audienceOf(["djeca", "djeca-bebe"]).ageGroup).toBe("kids");
    expect(audienceOf(["torbe"])).toEqual({ gender: "unisex", ageGroup: "adult" });
  });
});
