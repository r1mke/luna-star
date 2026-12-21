/**
 * Pure builder of the product feed (RSS 2.0 with Google's `g:` fields), read
 * by both Google Merchant Center and the Meta catalog. One item per variant.
 * Rows with a banned word are left out completely (CLAUDE.md rule 8).
 */
import { getProductPriceDisplay } from "@/domain";
import { bannedWordHits } from "@/domain/banned-words";
import { colorSlug } from "@/domain/product-selection";
import {
  categoryTrail,
  type CategoryNode,
  type PricingInputs,
} from "@/server/catalog/product-view";
import { escapeHtml } from "@/server/email/escape";
import { SITE_NAME } from "@/shared/page-metadata";

import { ONE_SIZE, schemaPrice } from "./json-ld";

export type FeedRow = {
  id: string;
  slug: string;
  name: string;
  description: string;
  basePrice: number;
  categoryId: string;
  images: { url: string; alt: string; colorId: string | null }[];
  variants: {
    sku: string;
    stock: number;
    priceOverride: number | null;
    color: { id: string; name: string };
    size: { label: string };
  }[];
};

const TITLE_MAX = 150;
const EXTRA_IMAGES = 10;

/** XML allows no control characters except line breaks and tabs. */
const xml = (value: string) => escapeHtml(value.replace(/[^\P{Cc}\n\t]/gu, ""));
const tag = (name: string, value: string | null) =>
  value === null ? "" : `<g:${name}>${xml(value)}</g:${name}>`;

/** Required by Google for clothing; read from the category addresses (zene-…, muskarci-…, djeca-…). */
export function audienceOf(slugs: readonly string[]): { gender: string; ageGroup: string } {
  const words = new Set(slugs.flatMap((slug) => slug.split("-")));
  if (words.has("djeca") || words.has("bebe")) return { gender: "unisex", ageGroup: "kids" };
  if (words.has("zene")) return { gender: "female", ageGroup: "adult" };
  if (words.has("muskarci")) return { gender: "male", ageGroup: "adult" };
  return { gender: "unisex", ageGroup: "adult" };
}

function items(
  row: FeedRow,
  categories: readonly CategoryNode[],
  ctx: PricingInputs,
  shippingFee: number,
  url: (path: string) => string,
  now: Date,
): string[] {
  const trail = categoryTrail(categories, row.categoryId);
  const audience = audienceOf(trail.map((c) => c.slug));
  return row.variants.flatMap((v) => {
    const photos = row.images
      .filter((i) => i.colorId === v.color.id || i.colorId === null)
      .map((i) => url(i.url));
    // Both catalogs reject items without a photo.
    if (photos.length === 0) return [];
    const size = v.size.label === ONE_SIZE ? null : v.size.label;
    const { price, finalPrice } = getProductPriceDisplay(
      {
        productId: row.id,
        categoryIds: ctx.ancestors[row.categoryId] ?? [row.categoryId],
        price: v.priceOverride ?? row.basePrice,
      },
      ctx.discounts,
      now,
    );
    const title = [row.name, v.color.name, size].filter(Boolean).join(", ");
    return [
      "<item>" +
        tag("id", v.sku) +
        tag("item_group_id", row.id) +
        tag("title", title.slice(0, TITLE_MAX)) +
        tag("description", row.description || row.name) +
        tag("link", url(`/proizvod/${row.slug}?boja=${colorSlug(v.color.name)}`)) +
        tag("image_link", photos[0]!) +
        photos
          .slice(1, EXTRA_IMAGES + 1)
          .map((photo) => tag("additional_image_link", photo))
          .join("") +
        tag("availability", v.stock > 0 ? "in_stock" : "out_of_stock") +
        tag("price", `${schemaPrice(price)} BAM`) +
        tag("sale_price", finalPrice < price ? `${schemaPrice(finalPrice)} BAM` : null) +
        tag("brand", SITE_NAME) +
        tag("identifier_exists", "no") +
        tag("condition", "new") +
        tag("color", v.color.name) +
        tag("size", size) +
        tag("gender", audience.gender) +
        tag("age_group", audience.ageGroup) +
        tag("product_type", trail.map((c) => c.name).join(" > ")) +
        `<g:shipping>${tag("country", "BA")}${tag("price", `${schemaPrice(shippingFee)} BAM`)}</g:shipping>` +
        "</item>",
    ];
  });
}

export function buildProductFeed({
  rows,
  categories,
  ctx,
  bannedWords,
  shippingFee,
  url,
  now,
}: {
  rows: readonly FeedRow[];
  categories: readonly CategoryNode[];
  ctx: PricingInputs;
  bannedWords: readonly string[];
  shippingFee: number;
  url: (path: string) => string;
  now: Date;
}): string {
  const allowed = rows.filter((row) => {
    const names = [
      ...categoryTrail(categories, row.categoryId),
      ...row.variants.map((v) => v.color),
    ];
    const texts = {
      name: row.name,
      slug: row.slug,
      description: row.description,
      // Category and colour names also end up in the feed.
      imageAlts: names.map((n) => n.name),
    };
    return bannedWordHits(texts, bannedWords).length === 0;
  });
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>`,
    `<title>${SITE_NAME}</title><link>${xml(url("/"))}</link><description>Ponuda butika ${SITE_NAME}</description>`,
    ...allowed.flatMap((row) => items(row, categories, ctx, shippingFee, url, now)),
    `</channel></rss>`,
  ].join("\n");
}
