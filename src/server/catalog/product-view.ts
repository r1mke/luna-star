/**
 * Pure builders: cached catalog rows + pricing context + `now` → what the
 * product page, related strip and search render. No I/O (unit-testable);
 * prices always come from the domain, computed at request time so weekly
 * discounts and bundle windows switch exactly at midnight (Sarajevo).
 */
import {
  getProductPriceDisplay,
  isBundleActive,
  isValidBundle,
  priceCart,
  stockBadge,
  type Bundle,
  type Discount,
  type StockBadge,
} from "@/domain";
import { colorSlug } from "@/domain/product-selection";
import { sizeGuideFor, type SizeGuide } from "@/domain/size-guide";

// ---------------------------------------------------------------------------
// Row shapes (what the cached queries return)
// ---------------------------------------------------------------------------

export type ImageRow = {
  id: string;
  url: string;
  alt: string;
  width: number;
  height: number;
  colorId: string | null;
  isVideo: boolean;
};

export type VariantRow = {
  id: string;
  sku: string;
  stock: number;
  priceOverride: number | null;
  colorId: string;
  size: { label: string; position: number };
};

export type BundleProductRow = {
  id: string;
  slug: string;
  name: string;
  status: string;
  basePrice: number;
  categoryId: string;
  images: { url: string; alt: string }[];
  variants: { id: string; stock: number }[];
};

export type ProductBundleRow = {
  id: string;
  name: string;
  price: number;
  active: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  items: { quantity: number; product: BundleProductRow }[];
};

export type ProductRow = {
  id: string;
  slug: string;
  name: string;
  description: string;
  composition: string | null;
  careInstructions: string | null;
  basePrice: number;
  seoTitle: string | null;
  seoDescription: string | null;
  categoryId: string;
  category: { id: string; exchangeable: boolean };
  sizeSystem: { name: string };
  colors: { color: { id: string; name: string; hex: string } }[];
  images: ImageRow[];
  variants: VariantRow[];
  bundleItems: { bundle: ProductBundleRow }[];
};

export type CategoryNode = { id: string; name: string; slug: string; parentId: string | null };

/** Card data shared by related products and search (minimal shape, see components/product). */
export type ProductCardRow = {
  id: string;
  slug: string;
  name: string;
  basePrice: number;
  categoryId: string;
  images: { url: string; alt: string }[];
};

export type PricingInputs = {
  discounts: readonly Discount[];
  bundles: readonly Bundle[];
  ancestors: Record<string, string[]>;
};

// ---------------------------------------------------------------------------
// View shapes (serializable, sent to client components)
// ---------------------------------------------------------------------------

export type ImageView = Omit<ImageRow, "colorId">;

export type ColorView = {
  id: string;
  name: string;
  hex: string;
  slug: string;
  images: ImageView[];
};

export type VariantView = {
  id: string;
  sku: string;
  colorId: string;
  sizeLabel: string;
  sizePosition: number;
  stock: number;
  price: number;
  finalPrice: number;
  discountLabel: string | null;
  percentOff: number | null;
};

export type BundleItemView = {
  productId: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  quantity: number;
  isCurrent: boolean;
  /** Set when the product needs no choice (exactly one variant in stock): added directly. */
  autoVariantId: string | null;
};

export type BundleOfferView = {
  id: string;
  name: string;
  /** Package price for one set. */
  price: number;
  /** One set at individual (already discounted) prices. */
  regularTotal: number;
  items: BundleItemView[];
};

export type BreadcrumbItem = { name: string; slug: string };

export type ProductView = {
  id: string;
  slug: string;
  name: string;
  description: string;
  composition: string | null;
  care: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  categoryId: string;
  exchangeable: boolean;
  breadcrumb: BreadcrumbItem[];
  sizeSystemName: string;
  sizeGuide: SizeGuide | null;
  colors: ColorView[];
  variants: VariantView[];
  /** Base price display (before a size is chosen). */
  price: number;
  finalPrice: number;
  discountLabel: string | null;
  percentOff: number | null;
  badge: StockBadge | null;
  lowStockThreshold: number;
  bundles: BundleOfferView[];
};

export type ProductCardView = {
  id: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  imageAlt: string;
  price: number;
  finalPrice: number;
};

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------

/** Root-first category chain for the breadcrumb. Cycles are cut. */
export function categoryTrail(
  categories: readonly CategoryNode[],
  categoryId: string,
): BreadcrumbItem[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const trail: BreadcrumbItem[] = [];
  const seen = new Set<string>();
  let current = byId.get(categoryId);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    trail.unshift({ name: current.name, slug: current.slug });
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return trail;
}

/** Images of one color: its own images plus the "all colors" ones, in position order. */
function imagesFor(images: readonly ImageRow[], colorId: string): ImageView[] {
  return images
    .filter((img) => img.colorId === colorId || img.colorId === null)
    .map((img) => ({
      id: img.id,
      url: img.url,
      alt: img.alt,
      width: img.width,
      height: img.height,
      isVideo: img.isVideo,
    }));
}

function categoryIdsOf(categoryId: string, ancestors: Record<string, string[]>): string[] {
  return ancestors[categoryId] ?? [categoryId];
}

function bundleOffers(row: ProductRow, ctx: PricingInputs, now: Date): BundleOfferView[] {
  const offers: BundleOfferView[] = [];
  for (const { bundle } of row.bundleItems) {
    const domainBundle: Bundle = {
      id: bundle.id,
      name: bundle.name,
      price: bundle.price,
      active: bundle.active,
      startsAt: bundle.startsAt,
      endsAt: bundle.endsAt,
      items: bundle.items.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
    };
    if (!isBundleActive(domainBundle, now) || !isValidBundle(domainBundle)) continue;
    // Every product must be on sale and in stock, otherwise the set can't be bought.
    const sellable = bundle.items.every(
      (i) =>
        i.product.status === "PUBLISHED" &&
        i.product.variants.reduce((sum, v) => sum + Math.max(0, v.stock), 0) >= i.quantity,
    );
    if (!sellable) continue;

    const cart = bundle.items.map((i) => ({
      variantId: `bundle-preview:${i.product.id}`,
      productId: i.product.id,
      categoryIds: categoryIdsOf(i.product.categoryId, ctx.ancestors),
      unitPrice: i.product.basePrice,
      quantity: i.quantity,
    }));
    const regular = priceCart({ cart, discounts: ctx.discounts, bundles: [], now });
    const packaged = priceCart({ cart, discounts: ctx.discounts, bundles: [domainBundle], now });
    // Only advertise the set when the domain would actually apply it.
    if (packaged.itemsTotal >= regular.itemsTotal) continue;

    offers.push({
      id: bundle.id,
      name: bundle.name,
      price: packaged.itemsTotal,
      regularTotal: regular.itemsTotal,
      items: bundle.items.map((i) => {
        const inStock = i.product.variants.filter((v) => v.stock > 0);
        return {
          productId: i.product.id,
          slug: i.product.slug,
          name: i.product.name,
          imageUrl: i.product.images[0]?.url ?? null,
          quantity: i.quantity,
          isCurrent: i.product.id === row.id,
          autoVariantId:
            i.product.variants.length === 1 && inStock.length === 1 ? inStock[0].id : null,
        };
      }),
    });
  }
  return offers;
}

export function buildProductView(
  row: ProductRow,
  categories: readonly CategoryNode[],
  ctx: PricingInputs,
  settings: { stockLowThreshold: number },
  now: Date,
): ProductView {
  const categoryIds = categoryIdsOf(row.categoryId, ctx.ancestors);
  const display = (price: number) =>
    getProductPriceDisplay({ productId: row.id, categoryIds, price }, ctx.discounts, now);

  const base = display(row.basePrice);
  const variants: VariantView[] = row.variants
    .map((v) => {
      const d = display(v.priceOverride ?? row.basePrice);
      return {
        id: v.id,
        sku: v.sku,
        colorId: v.colorId,
        sizeLabel: v.size.label,
        sizePosition: v.size.position,
        stock: Math.max(0, v.stock),
        price: d.price,
        finalPrice: d.finalPrice,
        discountLabel: d.discountLabel,
        percentOff: d.percentOff,
      };
    })
    .sort((a, b) => a.sizePosition - b.sizePosition);

  const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    composition: row.composition,
    care: row.careInstructions,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    categoryId: row.categoryId,
    exchangeable: row.category.exchangeable,
    breadcrumb: categoryTrail(categories, row.categoryId),
    sizeSystemName: row.sizeSystem.name,
    sizeGuide: sizeGuideFor(row.sizeSystem.name),
    colors: row.colors.map(({ color }) => ({
      id: color.id,
      name: color.name,
      hex: color.hex,
      slug: colorSlug(color.name),
      images: imagesFor(row.images, color.id),
    })),
    variants,
    price: base.price,
    finalPrice: base.finalPrice,
    discountLabel: base.discountLabel,
    percentOff: base.percentOff,
    badge: stockBadge(totalStock, settings.stockLowThreshold),
    lowStockThreshold: settings.stockLowThreshold,
    bundles: bundleOffers(row, ctx, now),
  };
}

export function buildCardView(row: ProductCardRow, ctx: PricingInputs, now: Date): ProductCardView {
  const d = getProductPriceDisplay(
    {
      productId: row.id,
      categoryIds: categoryIdsOf(row.categoryId, ctx.ancestors),
      price: row.basePrice,
    },
    ctx.discounts,
    now,
  );
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    imageUrl: row.images[0]?.url ?? null,
    imageAlt: row.images[0]?.alt || row.name,
    price: d.price,
    finalPrice: d.finalPrice,
  };
}
