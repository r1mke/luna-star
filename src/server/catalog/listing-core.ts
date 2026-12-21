/**
 * Pure part of product listings: database rows + pricing context + `now` →
 * product cards, facets and a page. No I/O, so it is unit-testable; the
 * loading and caching live in `listing.ts`.
 */
import {
  getProductPriceDisplay,
  stockBadge,
  type Discount,
  type ProductPriceDisplay,
  type StockBadge,
} from "@/domain";
import {
  filterByPrice,
  paginate,
  sizeRangeLabel,
  sortListing,
  type ListingSortKey,
} from "@/domain/listing-filters";
import { colorSlug } from "@/shared/schemas/listing";

export type ListingRow = {
  id: string;
  slug: string;
  name: string;
  categoryId: string;
  basePrice: number;
  isNew: boolean;
  isFeatured: boolean;
  publishedAt: Date | null;
  createdAt: Date;
  /** Product colors in display order. */
  colors: { id: string; name: string; hex: string }[];
  /** Images (no videos) ordered by position. */
  images: { url: string; alt: string; width: number; height: number; colorId: string | null }[];
  variants: {
    colorId: string;
    stock: number;
    size: string;
    /** Sort key of the size: size system position, then size position. */
    sizeOrder: number;
  }[];
};

export type CardImage = { url: string; alt: string; width: number; height: number };

export type ProductCardData = {
  id: string;
  slug: string;
  name: string;
  image: CardImage | null;
  /** Second photo of the first color, shown on hover (desktop); null when there is none. */
  hoverImage: CardImage | null;
  /** First 5 color swatches; `moreColors` counts the rest ("+N"). */
  colors: { name: string; hex: string }[];
  moreColors: number;
  price: ProductPriceDisplay;
  isNew: boolean;
  stock: StockBadge | null;
  /** Range of in-stock sizes, e.g. "S–XL"; empty for one-size products. */
  sizeRange: string;
};

export type PricingInputs = {
  discounts: readonly Discount[];
  ancestors: Readonly<Record<string, readonly string[]>>;
};

export const CARD_MAX_COLORS = 5;
/** One-size label (bags, perfumes); not shown as a size range or facet. */
export const ONE_SIZE_LABEL = "UNI";

function pickImages(row: ListingRow): { image: CardImage | null; hoverImage: CardImage | null } {
  const strip = ({ url, alt, width, height }: ListingRow["images"][number]): CardImage => ({
    url,
    alt: alt || row.name,
    width,
    height,
  });
  const firstColor = row.colors[0]?.id;
  const ofFirst = row.images.filter((i) => i.colorId === firstColor || i.colorId === null);
  const ordered = ofFirst.length > 0 ? ofFirst : row.images;
  return {
    image: ordered[0] ? strip(ordered[0]) : null,
    // Hover shows another photo of the SAME color only (e.g. back view). Never
    // another color: the card would look like the product changed color.
    hoverImage: ofFirst[1] ? strip(ofFirst[1]) : null,
  };
}

/** Sizes with stock, ordered by the size system order. */
function inStockSizes(row: ListingRow): string[] {
  const sizes: { size: string; order: number }[] = [];
  for (const v of row.variants) {
    if (v.stock <= 0 || v.size === ONE_SIZE_LABEL) continue;
    if (!sizes.some((s) => s.size === v.size)) sizes.push({ size: v.size, order: v.sizeOrder });
  }
  return sizes.sort((a, b) => a.order - b.order).map((s) => s.size);
}

export type PricedRow = { row: ListingRow; price: ProductPriceDisplay };

/** Prices rows for `now` with the domain's best-discount rule. */
export function priceRows(rows: readonly ListingRow[], ctx: PricingInputs, now: Date): PricedRow[] {
  return rows.map((row) => ({
    row,
    price: getProductPriceDisplay(
      {
        productId: row.id,
        categoryIds: ctx.ancestors[row.categoryId] ?? [row.categoryId],
        price: row.basePrice,
      },
      ctx.discounts,
      now,
    ),
  }));
}

export function isOnSale(price: ProductPriceDisplay): boolean {
  return price.finalPrice < price.price;
}

export function toProductCard(
  { row, price }: PricedRow,
  stockLowThreshold: number,
): ProductCardData {
  const totalStock = row.variants.reduce((sum, v) => sum + Math.max(0, v.stock), 0);
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    ...pickImages(row),
    colors: row.colors.slice(0, CARD_MAX_COLORS).map(({ name, hex }) => ({ name, hex })),
    moreColors: Math.max(0, row.colors.length - CARD_MAX_COLORS),
    price,
    isNew: row.isNew,
    stock: stockBadge(totalStock, stockLowThreshold),
    sizeRange: sizeRangeLabel(inStockSizes(row)),
  };
}

export type ListingFacets = {
  sizes: { label: string; count: number }[];
  colors: { slug: string; name: string; hex: string; count: number }[];
  /** Effective price range (feninga) of the unfiltered set, null when empty. */
  price: { min: number; max: number } | null;
};

/** Filter values available in a set of products (sizes with stock, product colors, price range). */
export function buildFacets(priced: readonly PricedRow[]): ListingFacets {
  const sizes = new Map<string, { count: number; order: number }>();
  const colors = new Map<string, { name: string; hex: string; count: number; order: number }>();
  let min = Infinity;
  let max = -Infinity;
  for (const { row, price } of priced) {
    min = Math.min(min, price.finalPrice);
    max = Math.max(max, price.finalPrice);
    const seenSizes = new Set<string>();
    for (const v of row.variants) {
      if (v.stock <= 0 || v.size === ONE_SIZE_LABEL || seenSizes.has(v.size)) continue;
      seenSizes.add(v.size);
      const entry = sizes.get(v.size) ?? { count: 0, order: v.sizeOrder };
      entry.count += 1;
      entry.order = Math.min(entry.order, v.sizeOrder);
      sizes.set(v.size, entry);
    }
    row.colors.forEach((c, i) => {
      const slug = colorSlug(c.name);
      const entry = colors.get(slug) ?? { name: c.name, hex: c.hex, count: 0, order: i };
      entry.count += 1;
      colors.set(slug, entry);
    });
  }
  return {
    sizes: [...sizes]
      .sort((a, b) => a[1].order - b[1].order || a[0].localeCompare(b[0], "bs"))
      .map(([label, { count }]) => ({ label, count })),
    colors: [...colors]
      .sort((a, b) => b[1].count - a[1].count || a[1].name.localeCompare(b[1].name, "bs"))
      .map(([slug, { name, hex, count }]) => ({ slug, name, hex, count })),
    price: priced.length > 0 ? { min, max } : null,
  };
}

export type ListingPage = {
  items: ProductCardData[];
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
};

/**
 * Sale filter, effective-price filter, sort and pagination over priced rows.
 * Rows are already narrowed by the database (category, sizes, colors, stock).
 */
export function buildListingPage(
  priced: readonly PricedRow[],
  options: {
    onSale: boolean;
    priceMin: number | null;
    priceMax: number | null;
    sort: ListingSortKey;
    page: number;
    pageSize: number;
    stockLowThreshold: number;
  },
): ListingPage {
  const items = priced.map((p) => ({
    ...p,
    id: p.row.id,
    finalPrice: p.price.finalPrice,
    isFeatured: p.row.isFeatured,
    publishedAt: (p.row.publishedAt ?? p.row.createdAt).getTime(),
  }));
  const onSale = options.onSale ? items.filter((i) => isOnSale(i.price)) : items;
  const inRange = filterByPrice(onSale, options.priceMin, options.priceMax);
  const sorted = sortListing(inRange, options.sort);
  const page = paginate(sorted, options.page, options.pageSize);
  return {
    ...page,
    items: page.items.map((i) => toProductCard(i, options.stockLowThreshold)),
  };
}
