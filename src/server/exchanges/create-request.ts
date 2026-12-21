import "server-only";

import { checkEligibility, ELIGIBILITY_MESSAGES, isDomainError } from "@/domain";
import { checkReplacements, type ReplacementFailure } from "@/domain/exchange-request";
import { db } from "@/server/db";
import { notifySafely, onExchangeRequested } from "@/server/notifications";
import { rateLimit } from "@/server/rate-limit";
import { getShopSettings } from "@/server/settings";
import { exchangeRequestSchema } from "@/shared/schemas/exchange-request";

import { eligibilityItemSelect, toEligibilityItem } from "./eligibility";

/** 10 requests per customer per hour (CLAUDE.md rule 6). */
export const EXCHANGE_RATE_LIMIT = { limit: 10, windowMs: 60 * 60_000 } as const;

export const CREATE_REQUEST_MESSAGES = {
  rateLimited: "Previše zahtjeva. Pokušajte ponovo za sat vremena ili nas nazovite.",
  invalid: "Provjerite označena polja.",
  notFound: "Narudžba nije pronađena.",
  error: "Zahtjev trenutno nije moguće poslati. Pokušajte ponovo ili nas nazovite.",
} as const;

const REPLACEMENT_MESSAGES: Record<ReplacementFailure, string> = {
  WRONG_PRODUCT: "Odabrana zamjena nije dostupna za ovaj artikal. Odaberite ponovo.",
  SAME_VARIANT: "Odaberite veličinu ili boju koja se razlikuje od one koju već imate.",
  OUT_OF_STOCK:
    "Odabrane veličine ili boje više nema dovoljno na stanju. Odaberite drugu ili zatražite povrat.",
};

export type CreateRequestResult =
  | { status: "OK"; requestId: string }
  | { status: "INVALID"; message: string; fieldErrors: Record<string, string> }
  | {
      status: "RATE_LIMITED" | "NOT_FOUND" | "NOT_ELIGIBLE" | "REPLACEMENT_UNAVAILABLE" | "ERROR";
      message: string;
    };

type TransactionResult = Exclude<CreateRequestResult, { status: "INVALID" }>;

/**
 * Creates an exchange/return request for the customer's own order.
 *
 * The Order row is locked (FOR UPDATE) before anything is read, so two
 * concurrent requests for the same line run one after the other and the
 * second one sees the units taken by the first. Stock is only checked:
 * the admin's approval reserves it.
 */
export async function createExchangeRequest(
  input: unknown,
  ctx: { userId: string; now?: Date },
): Promise<CreateRequestResult> {
  const rl = await rateLimit(`exchange:${ctx.userId}`, EXCHANGE_RATE_LIMIT);
  if (!rl.ok) return { status: "RATE_LIMITED", message: CREATE_REQUEST_MESSAGES.rateLimited };

  const parsed = exchangeRequestSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[issue.path.join(".")] ??= issue.message;
    return { status: "INVALID", message: CREATE_REQUEST_MESSAGES.invalid, fieldErrors };
  }
  const data = parsed.data;

  let result: TransactionResult;
  try {
    const { exchangeWindowDays } = await getShopSettings();
    result = await db.$transaction(
      async (tx): Promise<TransactionResult> => {
        const locked = await tx.$queryRaw<{ id: string }[]>`
          SELECT "id" FROM "Order"
          WHERE "number" = ${data.orderNumber} AND "userId" = ${ctx.userId}
          FOR UPDATE`;
        const orderId = locked[0]?.id;
        if (!orderId) return { status: "NOT_FOUND", message: CREATE_REQUEST_MESSAGES.notFound };

        const order = await tx.order.findUniqueOrThrow({
          where: { id: orderId },
          select: { status: true, deliveredAt: true, items: { select: eligibilityItemSelect } },
        });
        const itemsById = new Map(order.items.map((i) => [i.id, i]));
        // A line of someone else's order looks exactly like an unknown one.
        if (data.items.some((i) => !itemsById.has(i.orderItemId))) {
          return { status: "NOT_FOUND", message: CREATE_REQUEST_MESSAGES.notFound };
        }

        const eligibility = checkEligibility({
          orderStatus: order.status,
          deliveredAt: order.deliveredAt,
          now: ctx.now ?? new Date(),
          windowDays: exchangeWindowDays,
          items: order.items.map(toEligibilityItem),
          requested: data.items,
          reason: data.reason,
        });
        if (!eligibility.ok) {
          return { status: "NOT_ELIGIBLE", message: ELIGIBILITY_MESSAGES[eligibility.reason] };
        }

        if (data.type === "EXCHANGE") {
          const variants = await tx.variant.findMany({
            where: { id: { in: data.items.map((i) => i.newVariantId ?? "") } },
            select: { id: true, productId: true, stock: true },
          });
          const variantsById = new Map(variants.map((v) => [v.id, v]));
          const check = checkReplacements(
            data.items.map((i) => ({
              productId: itemsById.get(i.orderItemId)!.productId,
              variantId: itemsById.get(i.orderItemId)!.variantId,
              quantity: i.quantity,
              replacement: variantsById.get(i.newVariantId ?? "") ?? null,
            })),
          );
          if (!check.ok) {
            return {
              status: "REPLACEMENT_UNAVAILABLE",
              message: REPLACEMENT_MESSAGES[check.reason],
            };
          }
        }

        const request = await tx.exchangeRequest.create({
          data: {
            orderId,
            userId: ctx.userId,
            type: data.type,
            reason: data.reason,
            customerNote: data.note ?? null,
            items: {
              create: data.items.map((i) => ({
                orderItemId: i.orderItemId,
                quantity: i.quantity,
                newVariantId: data.type === "EXCHANGE" ? i.newVariantId : null,
              })),
            },
            events: { create: { fromStatus: null, toStatus: "PENDING", actorUserId: ctx.userId } },
          },
          select: { id: true },
        });
        return { status: "OK", requestId: request.id };
      },
      { maxWait: 10_000, timeout: 20_000 },
    );
  } catch (error) {
    // Type only: the input may contain personal data.
    console.error(
      "createExchangeRequest failed:",
      isDomainError(error) ? error.code : error instanceof Error ? error.name : typeof error,
    );
    return { status: "ERROR", message: CREATE_REQUEST_MESSAGES.error };
  }

  if (result.status === "OK") {
    const { requestId } = result;
    await notifySafely(() => onExchangeRequested({ requestId }));
  }
  return result;
}
