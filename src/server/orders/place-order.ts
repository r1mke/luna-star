import "server-only";

import { randomInt } from "node:crypto";

import type { ShippingZone } from "@/domain";
import { env } from "@/env";
import { findCity } from "@/server/cities";
import { db } from "@/server/db";
import { getPricingContext } from "@/server/pricing/context";
import { rateLimit } from "@/server/rate-limit";
import { OutOfStockError, reserveStock } from "@/server/stock";
import { isHoneypotFilled, placeOrderSchema } from "@/shared/schemas/checkout";

import type { CartItemDTO, PricedCartDTO } from "./cart-pricing";
import { onOrderPlaced } from "./events";
import { formatOrderNumber, nextOrderNumber } from "./order-number";
import { verifyOrderToken } from "./order-token";
import { loadShippingSettings, priceCartLines } from "./price-cart";

/** 5 orders per IP per 10 minutes (CLAUDE.md rule 6). */
export const ORDER_RATE_LIMIT = { limit: 5, windowMs: 10 * 60_000 } as const;

export const PLACE_ORDER_MESSAGES = {
  rateLimited: "Previše pokušaja narudžbe. Pokušajte ponovo za nekoliko minuta.",
  invalid: "Provjerite označena polja.",
  invalidCity: "Odabrani grad nije pronađen. Odaberite grad ponovo.",
  emptyCart: "Korpa je prazna.",
  unavailable: "Neki artikli više nisu dostupni. Uklonite ih iz korpe pa pokušajte ponovo.",
  outOfStock: (names: string[]) =>
    `Nažalost, nema dovoljno na stanju: ${names.join(", ")}. Smanjite količinu ili uklonite artikal.`,
  priceChanged: "Cijene su se promijenile. Provjerite novi iznos i potvrdite narudžbu ponovo.",
  error: "Narudžbu trenutno nije moguće poslati. Pokušajte ponovo ili nas nazovite.",
} as const;

export type PlaceOrderResult =
  | {
      status: "OK";
      orderId: string;
      orderNumber: string;
      createAccount: boolean;
      /** Products whose stock changed (for cache invalidation). */
      productIds: string[];
    }
  /** Honeypot filled: looks like success to the bot, nothing was created. */
  | { status: "IGNORED"; orderNumber: string }
  | { status: "INVALID"; message: string; fieldErrors: Record<string, string> }
  | { status: "RATE_LIMITED"; message: string }
  | { status: "INVALID_CITY"; message: string }
  | { status: "UNAVAILABLE"; message: string; variantIds: string[]; cart: PricedCartDTO }
  | { status: "OUT_OF_STOCK"; message: string; variantIds: string[]; cart: PricedCartDTO }
  | { status: "PRICE_CHANGED"; message: string; cart: PricedCartDTO }
  | { status: "ERROR"; message: string };

const DEV_ORDER_LOOKUP_SECRET = "dev-only-insecure-order-lookup-secret-do-not-use";

/** HMAC key for the confirmation cookie. Fixed fallback only outside production. */
export function orderLookupSecret(): string {
  if (env.ORDER_LOOKUP_SECRET) return env.ORDER_LOOKUP_SECRET;
  if (env.NODE_ENV === "production") {
    throw new Error("ORDER_LOOKUP_SECRET must be set in production");
  }
  return DEV_ORDER_LOOKUP_SECRET;
}

const itemLabel = (item: CartItemDTO) =>
  item.product
    ? `${item.product.name} (${item.product.colorName}, ${item.product.sizeLabel})`
    : "Nepoznat artikal";

/** Thrown inside the transaction to roll back and return a result instead. */
class Abort extends Error {
  constructor(readonly result: PlaceOrderResult) {
    super(result.status);
  }
}

/**
 * Places a cash-on-delivery order. Thin service: rate limit → schema →
 * honeypot → one transaction (re-price with the domain from DB data, city
 * zone from the DB, atomic stock reservation, snapshot rows). The client's
 * prices are never used; `expectedTotal` only detects a changed price.
 * Never logs personal data.
 */
export async function placeOrder(
  input: unknown,
  /** `userId`: the signed-in customer (from the session, never from the client). */
  ctx: { ip: string; now?: Date; userId?: string | null },
): Promise<PlaceOrderResult> {
  const rl = await rateLimit(`order:${ctx.ip}`, ORDER_RATE_LIMIT);
  if (!rl.ok) return { status: "RATE_LIMITED", message: PLACE_ORDER_MESSAGES.rateLimited };

  const parsed = placeOrderSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fieldErrors[key] ??= issue.message;
    }
    const message = fieldErrors.lines
      ? PLACE_ORDER_MESSAGES.emptyCart
      : PLACE_ORDER_MESSAGES.invalid;
    return { status: "INVALID", message, fieldErrors };
  }
  const data = parsed.data;

  if (isHoneypotFilled(data)) {
    return { status: "IGNORED", orderNumber: formatOrderNumber(randomInt(1, 999_999)) };
  }

  const now = ctx.now ?? new Date();
  // Cached, read-only context loaded before the transaction to keep it short.
  const [pricing, shippingSettings] = await Promise.all([
    getPricingContext(),
    loadShippingSettings(),
  ]);

  try {
    const order = await db.$transaction(
      async (tx) => {
        const city = await findCity(data.cityId, tx);
        if (!city) {
          throw new Abort({ status: "INVALID_CITY", message: PLACE_ORDER_MESSAGES.invalidCity });
        }
        const zone: ShippingZone = city.zone;

        const cart = await priceCartLines(data.lines, {
          client: tx,
          zone,
          now,
          pricing,
          shippingSettings,
        });

        const unavailable = cart.items.filter((i) => i.status === "unavailable");
        if (unavailable.length > 0 || cart.items.length === 0) {
          throw new Abort({
            status: "UNAVAILABLE",
            message: PLACE_ORDER_MESSAGES.unavailable,
            variantIds: unavailable.map((i) => i.variantId),
            cart,
          });
        }
        const short = cart.items.filter((i) => i.status === "insufficient");
        if (short.length > 0) {
          throw new Abort({
            status: "OUT_OF_STOCK",
            message: PLACE_ORDER_MESSAGES.outOfStock(short.map(itemLabel)),
            variantIds: short.map((i) => i.variantId),
            cart,
          });
        }
        if (data.expectedTotal !== undefined && data.expectedTotal !== cart.total) {
          throw new Abort({
            status: "PRICE_CHANGED",
            message: PLACE_ORDER_MESSAGES.priceChanged,
            cart,
          });
        }

        const number = await nextOrderNumber(tx);
        const created = await tx.order.create({
          data: {
            number,
            status: "NEW",
            userId: ctx.userId ?? null,
            fullName: data.fullName,
            email: data.email.toLowerCase(),
            phone: data.phone,
            street: data.street,
            cityName: city.name,
            postalCode: city.postalCode,
            zone,
            customerNote: data.note ?? null,
            subtotal: cart.subtotal,
            discountTotal: cart.discountTotal,
            shippingFee: cart.shipping.fee ?? 0,
            total: cart.total,
            items: {
              create: cart.items.flatMap((item) =>
                item.portions.map((p) => ({
                  variantId: item.variantId,
                  productId: item.product!.id,
                  productName: item.product!.name,
                  colorName: item.product!.colorName,
                  sizeLabel: item.product!.sizeLabel,
                  sku: item.product!.sku,
                  unitPrice: p.unitPrice,
                  finalUnitPrice: p.finalUnitPrice,
                  discountLabel: p.discountLabel,
                  bundleId: p.bundleId,
                  quantity: p.quantity,
                })),
              ),
            },
            events: { create: { fromStatus: null, toStatus: "NEW" } },
          },
          select: { id: true, number: true },
        });

        // Atomic conditional decrements; StockMovement rows carry the order id.
        try {
          await reserveStock(
            tx,
            cart.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
            { reason: "ORDER_PLACED", orderId: created.id },
          );
        } catch (error) {
          if (error instanceof OutOfStockError) {
            const ids = new Set(error.variantIds);
            const items = cart.items.filter((i) => ids.has(i.variantId));
            throw new Abort({
              status: "OUT_OF_STOCK",
              message: PLACE_ORDER_MESSAGES.outOfStock(items.map(itemLabel)),
              variantIds: [...ids],
              cart,
            });
          }
          throw error;
        }
        return { ...created, productIds: [...new Set(cart.items.map((i) => i.product!.id))] };
      },
      { maxWait: 10_000, timeout: 20_000 },
    );

    try {
      await onOrderPlaced(order.id);
    } catch {
      // Notifications must never undo or fail a committed order.
      console.error("onOrderPlaced failed for an order");
    }

    return {
      status: "OK",
      orderId: order.id,
      orderNumber: order.number,
      createAccount: data.createAccount,
      productIds: order.productIds,
    };
  } catch (error) {
    if (error instanceof Abort) return error.result;
    // Log the type only: the input contains personal data.
    console.error("placeOrder failed:", error instanceof Error ? error.name : typeof error);
    return { status: "ERROR", message: PLACE_ORDER_MESSAGES.error };
  }
}

export type OrderConfirmation = {
  number: string;
  fullName: string;
  email: string;
  phone: string;
  street: string;
  cityName: string;
  postalCode: string;
  zone: ShippingZone;
  subtotal: number;
  discountTotal: number;
  shippingFee: number;
  total: number;
  items: {
    id: string;
    productName: string;
    colorName: string;
    sizeLabel: string | null;
    quantity: number;
    unitPrice: number;
    finalUnitPrice: number;
    discountLabel: string | null;
    isBundle: boolean;
  }[];
};

/**
 * Order details for the confirmation page, ONLY when the signed cookie names
 * this very order. Anything else (no cookie, tampered, expired, other order)
 * returns null and the page shows a generic message without personal data.
 */
export async function getOrderForConfirmation(
  number: string,
  cookieValue: string | undefined,
  now: number = Date.now(),
): Promise<OrderConfirmation | null> {
  const orderId = verifyOrderToken(cookieValue, orderLookupSecret(), now);
  if (!orderId) return null;

  const order = await db.order.findFirst({
    where: { id: orderId, number },
    select: {
      number: true,
      fullName: true,
      email: true,
      phone: true,
      street: true,
      cityName: true,
      postalCode: true,
      zone: true,
      subtotal: true,
      discountTotal: true,
      shippingFee: true,
      total: true,
      items: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          productName: true,
          colorName: true,
          sizeLabel: true,
          quantity: true,
          unitPrice: true,
          finalUnitPrice: true,
          discountLabel: true,
          bundleId: true,
        },
      },
    },
  });
  if (!order) return null;
  return {
    ...order,
    items: order.items.map(({ bundleId, ...item }) => ({ ...item, isBundle: bundleId !== null })),
  };
}
