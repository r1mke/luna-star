/** Admin → Zamjene i povrati: list filters and the decision/processing forms. */
import {
  EXCHANGE_STATUSES,
  EXCHANGE_TYPES,
  RETURN_CONDITIONS,
  type ExchangeStatus,
  type ExchangeType,
} from "@/domain/types";
import { LIMITS } from "@/shared/limits";
import { MESSAGES, z } from "@/shared/validation/messages";

import {
  adminHref,
  checkboxSchema,
  idSchema,
  optionalText,
  PAGE_PARAM,
  pageParam,
  requiredText,
  searchSchema,
  urlParam,
  type RawSearchParams,
} from "./admin-common";
import { REFUND_METHODS } from "./admin-orders";

export type ExchangeListQuery = {
  status: ExchangeStatus | null;
  type: ExchangeType | null;
  q: string | null;
  page: number;
};

export function parseExchangeListQuery(params: RawSearchParams): ExchangeListQuery {
  return {
    status: urlParam(params, "status", z.enum(EXCHANGE_STATUSES)),
    type: urlParam(params, "vrsta", z.enum(EXCHANGE_TYPES)),
    q: urlParam(params, "q", searchSchema),
    page: pageParam(params),
  };
}

export function exchangeListHref(query: Partial<ExchangeListQuery>): string {
  return adminHref("/admin/zamjene", {
    status: query.status,
    vrsta: query.type,
    q: query.q,
    [PAGE_PARAM]: query.page,
  });
}

/** Per-item select fields `<prefix>:<request item id>` → [{ itemId, [key]: value }]. */
function itemFields(form: FormData, prefix: string, key: string) {
  return [...form.keys()]
    .filter((name) => name.startsWith(`${prefix}:`))
    .map((name) => ({ itemId: name.slice(prefix.length + 1), [key]: form.get(name) }));
}

const itemsMax = LIMITS.CART_LINES_MAX * LIMITS.QUANTITY_MAX;

/** The message is optional when approving, mandatory when rejecting (domain: validateDecision). */
export const exchangeDecisionSchema = z
  .object({
    requestId: idSchema,
    decision: z.enum(["APPROVE", "REJECT"]),
    message: optionalText(LIMITS.NOTE_MAX),
    /** Replacement variant per item (exchange only); staff may pick another size or color. */
    replacements: z
      .array(z.object({ itemId: idSchema, newVariantId: idSchema }))
      .max(itemsMax)
      .default([]),
  })
  .superRefine((value, ctx) => {
    if (value.decision === "REJECT" && value.message === null) {
      ctx.addIssue({ code: "custom", path: ["message"], message: MESSAGES.required });
    }
  });
export type ExchangeDecisionInput = z.output<typeof exchangeDecisionSchema>;

export const decisionFormInput = (form: FormData): Record<string, unknown> => ({
  ...Object.fromEntries(form),
  replacements: itemFields(form, "zamjena", "newVariantId"),
});

export const exchangeReceivedSchema = z.object({
  requestId: idSchema,
  items: z
    .array(z.object({ itemId: idSchema, condition: z.enum(RETURN_CONDITIONS) }))
    .min(1)
    .max(itemsMax),
});
export type ExchangeReceived = z.output<typeof exchangeReceivedSchema>;

export const receivedFormInput = (form: FormData): Record<string, unknown> => ({
  ...Object.fromEntries(form),
  items: itemFields(form, "stanje", "condition"),
});

export const exchangeShipmentSchema = z.object({
  requestId: idSchema,
  trackingNumber: requiredText(LIMITS.TRACKING_NUMBER_MAX),
});
export type ExchangeShipment = z.output<typeof exchangeShipmentSchema>;

export const exchangeRefundSchema = z.object({
  requestId: idSchema,
  refundMethod: z.enum(REFUND_METHODS),
  includeShipping: checkboxSchema,
});
export type ExchangeRefund = z.output<typeof exchangeRefundSchema>;

export const exchangeCompleteSchema = z.object({ requestId: idSchema });
export type ExchangeComplete = z.output<typeof exchangeCompleteSchema>;

export const exchangeNoteSchema = z.object({
  requestId: idSchema,
  internalNote: optionalText(LIMITS.INTERNAL_NOTE_MAX),
});
export type ExchangeNote = z.output<typeof exchangeNoteSchema>;

/**
 * Parses a processing form by its `step` field; the browser and the server
 * action use the same function. Null for an unknown step.
 */
export function parseExchangeStep(form: FormData) {
  const plain = Object.fromEntries(form);
  switch (form.get("step")) {
    case "decision":
      return exchangeDecisionSchema
        .transform((v) => ({ step: "decision" as const, ...v }))
        .safeParse(decisionFormInput(form));
    case "received":
      return exchangeReceivedSchema
        .transform((v) => ({ step: "received" as const, ...v }))
        .safeParse(receivedFormInput(form));
    case "shipment":
      return exchangeShipmentSchema
        .transform((v) => ({ step: "shipment" as const, ...v }))
        .safeParse(plain);
    case "refund":
      return exchangeRefundSchema
        .transform((v) => ({ step: "refund" as const, ...v }))
        .safeParse(plain);
    case "complete":
      return exchangeCompleteSchema
        .transform((v) => ({ step: "complete" as const, ...v }))
        .safeParse(plain);
    default:
      return null;
  }
}
