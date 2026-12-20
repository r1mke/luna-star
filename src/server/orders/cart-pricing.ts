/**
 * Pure mapping from loaded rows to the priced cart shown on /korpa, the
 * checkout summary and used to snapshot an order. No I/O: `price-cart.ts`
 * loads the rows and calls `buildPricedCart`. All amounts in feninga.
 */
import {
  priceCart,
  shippingFee,
  type CartLine as DomainCartLine,
  type ShippingSettings,
  type ShippingZone,
} from "@/domain";
import type { PricingContext } from "@/server/pricing/context";

export type CartItemStatus = "ok" | "insufficient" | "unavailable";

/** Part of a cart line priced the same way (the domain splits lines for bundles). */
export type CartPortion = {
  quantity: number;
  unitPrice: number;
  finalUnitPrice: number;
  lineTotal: number;
  discountLabel: string | null;
  bundleId: string | null;
  bundleName: string | null;
};

export type CartItemProduct = {
  id: string;
  name: string;
  slug: string;
  sku: string;
  colorName: string;
  sizeLabel: string;
  image: { url: string; alt: string } | null;
};

export type CartItemDTO = {
  variantId: string;
  /** Quantity requested by the cart. */
  quantity: number;
  status: CartItemStatus;
  /** Pieces in stock when `insufficient` (0 = sold out); null otherwise. */
  available: number | null;
  /** Null when the variant is unknown or its product is not published. */
  product: CartItemProduct | null;
  /** Regular unit price; null when unavailable. */
  unitPrice: number | null;
  lineTotal: number;
  portions: CartPortion[];
};

export type CartShippingDTO = {
  /** Null until the customer picks a city. */
  zone: ShippingZone | null;
  /** Null when the zone is unknown. */
  fee: number | null;
  kakanjFee: number;
  bihFee: number;
  freeShippingThreshold: number | null;
};

export type PricedCartDTO = {
  items: CartItemDTO[];
  subtotal: number;
  discountTotal: number;
  itemsTotal: number;
  shipping: CartShippingDTO;
  /** itemsTotal + shipping fee (fee counted as 0 while the zone is unknown). */
  total: number;
  /** Non-empty and every line is `ok`. */
  canCheckout: boolean;
};

/** The variant fields pricing needs (select shape in price-cart.ts). */
export type VariantRow = {
  id: string;
  sku: string;
  stock: number;
  priceOverride: number | null;
  colorId: string;
  color: { name: string };
  size: { label: string };
  product: {
    id: string;
    name: string;
    slug: string;
    basePrice: number;
    categoryId: string;
    status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
    images: { url: string; alt: string; colorId: string | null }[];
  };
};

export type BuildPricedCartInput = {
  lines: readonly { variantId: string; quantity: number }[];
  variants: readonly VariantRow[];
  pricing: Pick<PricingContext, "discounts" | "bundles" | "ancestors">;
  shippingSettings: ShippingSettings;
  zone: ShippingZone | null;
  now: Date;
};

/** Merges duplicate variant lines, keeping the first occurrence's position. */
export function mergeLines(
  lines: readonly { variantId: string; quantity: number }[],
): { variantId: string; quantity: number }[] {
  const merged = new Map<string, number>();
  for (const { variantId, quantity } of lines) {
    merged.set(variantId, (merged.get(variantId) ?? 0) + quantity);
  }
  return [...merged].map(([variantId, quantity]) => ({ variantId, quantity }));
}

/** First image of the variant's colour, else a colour-neutral image, else any image. */
function pickImage(variant: VariantRow): { url: string; alt: string } | null {
  const images = variant.product.images;
  const image =
    images.find((i) => i.colorId === variant.colorId) ??
    images.find((i) => i.colorId === null) ??
    images[0];
  if (!image) return null;
  return {
    url: image.url,
    alt: image.alt || `${variant.product.name}, ${variant.color.name}`,
  };
}

export function buildPricedCart({
  lines,
  variants,
  pricing,
  shippingSettings,
  zone,
  now,
}: BuildPricedCartInput): PricedCartDTO {
  const byId = new Map(variants.map((v) => [v.id, v]));
  const bundleNames = new Map(pricing.bundles.map((b) => [b.id, b.name]));

  const items: CartItemDTO[] = [];
  const domainCart: DomainCartLine[] = [];

  for (const { variantId, quantity } of mergeLines(lines)) {
    const variant = byId.get(variantId);
    if (!variant || variant.product.status !== "PUBLISHED") {
      items.push({
        variantId,
        quantity,
        status: "unavailable",
        available: 0,
        product: null,
        unitPrice: null,
        lineTotal: 0,
        portions: [],
      });
      continue;
    }
    const unitPrice = variant.priceOverride ?? variant.product.basePrice;
    const insufficient = variant.stock < quantity;
    items.push({
      variantId,
      quantity,
      status: insufficient ? "insufficient" : "ok",
      available: insufficient ? Math.max(0, variant.stock) : null,
      product: {
        id: variant.product.id,
        name: variant.product.name,
        slug: variant.product.slug,
        sku: variant.sku,
        colorName: variant.color.name,
        sizeLabel: variant.size.label,
        image: pickImage(variant),
      },
      unitPrice,
      lineTotal: 0,
      portions: [],
    });
    domainCart.push({
      variantId,
      productId: variant.product.id,
      categoryIds: pricing.ancestors[variant.product.categoryId] ?? [variant.product.categoryId],
      unitPrice,
      quantity,
    });
  }

  const priced = priceCart({
    cart: domainCart,
    discounts: pricing.discounts,
    bundles: pricing.bundles,
    now,
  });

  const itemById = new Map(items.map((i) => [i.variantId, i]));
  for (const line of priced.lines) {
    const item = itemById.get(line.variantId);
    if (!item) continue;
    item.portions.push({
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      finalUnitPrice: line.finalUnitPrice,
      lineTotal: line.lineTotal,
      discountLabel: line.appliedDiscount?.label ?? null,
      bundleId: line.bundleId,
      bundleName: line.bundleId ? (bundleNames.get(line.bundleId) ?? null) : null,
    });
    item.lineTotal += line.lineTotal;
  }

  const fee =
    zone === null
      ? null
      : shippingFee({ zone, itemsTotal: priced.itemsTotal, settings: shippingSettings });

  return {
    items,
    subtotal: priced.subtotal,
    discountTotal: priced.discountTotal,
    itemsTotal: priced.itemsTotal,
    shipping: {
      zone,
      fee,
      kakanjFee: shippingSettings.kakanjFee,
      bihFee: shippingSettings.bihFee,
      freeShippingThreshold: shippingSettings.freeShippingThreshold,
    },
    total: priced.itemsTotal + (fee ?? 0),
    canCheckout: items.length > 0 && items.every((i) => i.status === "ok"),
  };
}

/** Empty cart (e.g. invalid input): nothing to show, nothing to order. */
export function emptyPricedCart(shippingSettings: ShippingSettings): PricedCartDTO {
  return {
    items: [],
    subtotal: 0,
    discountTotal: 0,
    itemsTotal: 0,
    shipping: {
      zone: null,
      fee: null,
      kakanjFee: shippingSettings.kakanjFee,
      bihFee: shippingSettings.bihFee,
      freeShippingThreshold: shippingSettings.freeShippingThreshold,
    },
    total: 0,
    canCheckout: false,
  };
}
