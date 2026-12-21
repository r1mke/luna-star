"use server";

import { revalidateTag } from "next/cache";
import { cookies, headers } from "next/headers";

import { env } from "@/env";
import { getCurrentUser } from "@/server/auth/guards";
import { productTag } from "@/server/cache-tags";
import { ORDER_COOKIE_NAME, ORDER_TOKEN_TTL_MS, signOrderToken } from "@/server/orders/order-token";
import { orderLookupSecret, placeOrder, type PlaceOrderResult } from "@/server/orders/place-order";
import { clientIp } from "@/server/rate-limit";

export type PlaceOrderActionResult =
  | { status: "OK"; orderNumber: string; createAccount: boolean }
  | Exclude<PlaceOrderResult, { status: "OK" } | { status: "IGNORED" }>;

/**
 * Checkout submit. Thin: request context → `placeOrder` service → signed
 * httpOnly cookie that lets this browser see the confirmation details.
 */
export async function placeOrderAction(input: unknown): Promise<PlaceOrderActionResult> {
  // Resolve the secret first: a missing production secret must fail before an
  // order is committed, never after (the customer would retry and order twice).
  const secret = orderLookupSecret();
  // A signed-in customer's order belongs to the account; guests stay guests.
  const user = await getCurrentUser();
  const result = await placeOrder(input, {
    ip: clientIp(await headers()),
    userId: user?.id ?? null,
  });

  if (result.status === "IGNORED") {
    return { status: "OK", orderNumber: result.orderNumber, createAccount: false };
  }
  if (result.status !== "OK") return result;

  // Stock changed: mark these product pages stale (served once more, refreshed in the background).
  for (const id of result.productIds) revalidateTag(productTag(id), "max");

  (await cookies()).set(ORDER_COOKIE_NAME, signOrderToken(result.orderId, secret, Date.now()), {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/narudzba/potvrda",
    maxAge: ORDER_TOKEN_TTL_MS / 1000,
  });
  return { status: "OK", orderNumber: result.orderNumber, createAccount: result.createAccount };
}
