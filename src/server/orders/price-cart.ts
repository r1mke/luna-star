import "server-only";

import type { ShippingSettings, ShippingZone } from "@/domain";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { getPricingContext, type PricingContext } from "@/server/pricing/context";
import { getShopSettings } from "@/server/settings";
import { cartLinesSchema } from "@/shared/schemas/checkout";

import {
  buildPricedCart,
  emptyPricedCart,
  type PricedCartDTO,
  type VariantRow,
} from "./cart-pricing";

export type { PricedCartDTO };

type Client = Prisma.TransactionClient | PrismaClient;

export type PriceCartOptions = {
  /** Shipping zone from the server-side city lookup; null/undefined = not chosen yet. */
  zone?: ShippingZone | null;
  /** Transaction client when pricing an order (variants are re-read inside it). */
  client?: Client;
  now?: Date;
  /** Pre-loaded context (placeOrder loads it before opening the transaction). */
  pricing?: PricingContext;
  shippingSettings?: ShippingSettings;
};

/** Only the fields pricing and the order snapshot need. */
const variantSelect = {
  id: true,
  sku: true,
  stock: true,
  priceOverride: true,
  colorId: true,
  color: { select: { name: true } },
  size: { select: { label: true } },
  product: {
    select: {
      id: true,
      name: true,
      slug: true,
      basePrice: true,
      categoryId: true,
      status: true,
      images: {
        where: { isVideo: false },
        orderBy: { position: "asc" },
        select: { url: true, alt: true, colorId: true },
        take: 12,
      },
    },
  },
} satisfies Prisma.VariantSelect;

export async function loadShippingSettings(): Promise<ShippingSettings> {
  const { shipping } = await getShopSettings();
  return {
    kakanjFee: shipping.kakanjFee,
    bihFee: shipping.bihFee,
    freeShippingThreshold: shipping.freeShippingThreshold,
  };
}

/**
 * Prices cart lines on the server. Input is validated (ids + quantities only;
 * prices are never read from the client). Unknown or unpublished variants are
 * reported as `unavailable`, lines with too little stock as `insufficient`;
 * nothing is clamped silently.
 */
export async function priceCartLines(
  lines: unknown,
  options: PriceCartOptions = {},
): Promise<PricedCartDTO> {
  // Empty or invalid input (min 1 line, max lines, unique variants) → empty cart.
  const parsed = cartLinesSchema.safeParse(lines);
  const [pricing, shippingSettings] = await Promise.all([
    options.pricing ?? getPricingContext(),
    options.shippingSettings ?? loadShippingSettings(),
  ]);
  if (!parsed.success) return emptyPricedCart(shippingSettings);

  const client = options.client ?? db;
  const variants: VariantRow[] = await client.variant.findMany({
    where: { id: { in: parsed.data.map((l) => l.variantId) } },
    select: variantSelect,
  });

  return buildPricedCart({
    lines: parsed.data,
    variants,
    pricing,
    shippingSettings,
    zone: options.zone ?? null,
    now: options.now ?? new Date(),
  });
}
