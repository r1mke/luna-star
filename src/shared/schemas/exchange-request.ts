/**
 * Exchange/return request form (customer portal). The client sends ids and
 * quantities only; ownership, deadline, category and stock are checked by the
 * server (src/server/exchanges/create-request.ts).
 */
import { EXCHANGE_REASONS, EXCHANGE_TYPES } from "@/domain/types";
import { LIMITS } from "@/shared/limits";
import { MESSAGES, z } from "@/shared/validation/messages";

import { accountIdSchema, orderNumberSchema } from "./account";
import { noteSchema } from "./common";

export const EXCHANGE_REQUEST_MESSAGES = {
  noItems: "Odaberite barem jedan artikal",
  chooseReplacement: "Odaberite novu veličinu ili boju",
  chooseReason: "Odaberite razlog",
  describeReason: "Ukratko opišite razlog",
} as const;

export const exchangeRequestSchema = z
  .object({
    orderNumber: orderNumberSchema,
    type: z.enum(EXCHANGE_TYPES),
    reason: z.enum(EXCHANGE_REASONS, { error: EXCHANGE_REQUEST_MESSAGES.chooseReason }),
    note: noteSchema,
    items: z
      .array(
        z.object({
          orderItemId: accountIdSchema,
          quantity: z.number().int().min(1).max(LIMITS.QUANTITY_MAX),
          newVariantId: accountIdSchema.nullish(),
        }),
      )
      .min(1, { error: EXCHANGE_REQUEST_MESSAGES.noItems })
      // An order line per price portion, so an order can have more lines than the cart.
      .max(LIMITS.CART_LINES_MAX * 2)
      .refine((items) => new Set(items.map((i) => i.orderItemId)).size === items.length, {
        error: MESSAGES.invalid,
      }),
  })
  .superRefine(
    (v, ctx) => {
      if (v.reason === "OTHER" && !v.note) {
        ctx.addIssue({
          code: "custom",
          path: ["note"],
          message: EXCHANGE_REQUEST_MESSAGES.describeReason,
        });
      }
      if (v.type !== "EXCHANGE") return;
      v.items.forEach((item, i) => {
        if (!item?.newVariantId) {
          ctx.addIssue({
            code: "custom",
            path: ["items", i, "newVariantId"],
            message: EXCHANGE_REQUEST_MESSAGES.chooseReplacement,
          });
        }
      });
    },
    {
      // Also run when other fields are invalid, so the form shows every error at once.
      when: ({ value }) => Array.isArray((value as { items?: unknown } | null)?.items),
    },
  );

export type ExchangeRequestInput = z.input<typeof exchangeRequestSchema>;
export type ExchangeRequestValues = z.output<typeof exchangeRequestSchema>;
