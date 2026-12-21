/** Admin → Narudžbe: list filters and the forms on the order page. */
import {
  EXCHANGE_REASONS,
  ORDER_STATUSES,
  RETURN_CONDITIONS,
  SHIPPING_ZONES,
  type OrderStatus,
  type ShippingZone,
} from "@/domain/types";
import { LIMITS } from "@/shared/limits";
import { MESSAGES, z } from "@/shared/validation/messages";

import {
  adminHref,
  checkboxSchema,
  daySchema,
  idSchema,
  optionalText,
  PAGE_PARAM,
  pageParam,
  searchSchema,
  urlParam,
  type RawSearchParams,
} from "./admin-common";

export const REFUND_METHODS = ["CASH_IN_STORE", "BANK_TRANSFER"] as const;
export type RefundMethod = (typeof REFUND_METHODS)[number];
export const REFUND_METHOD_LABELS: Record<RefundMethod, string> = {
  CASH_IN_STORE: "Gotovina u butiku",
  BANK_TRANSFER: "Uplata na račun",
};

export const ZONE_LABELS: Record<ShippingZone, string> = {
  KAKANJ: "Kakanj",
  BIH: "Ostatak BiH",
};

// --- list ----------------------------------------------------------------------

export type OrderListQuery = {
  status: OrderStatus | null;
  zone: ShippingZone | null;
  from: string | null;
  to: string | null;
  q: string | null;
  page: number;
};

export function parseOrderListQuery(params: RawSearchParams): OrderListQuery {
  let from = urlParam(params, "od", daySchema);
  let to = urlParam(params, "do", daySchema);
  if (from && to && from > to) [from, to] = [to, from];
  return {
    status: urlParam(params, "status", z.enum(ORDER_STATUSES)),
    zone: urlParam(params, "zona", z.enum(SHIPPING_ZONES)),
    from,
    to,
    q: urlParam(params, "q", searchSchema),
    page: pageParam(params),
  };
}

export function orderListHref(query: Partial<OrderListQuery>): string {
  return adminHref("/admin/narudzbe", {
    status: query.status,
    zona: query.zone,
    od: query.from,
    do: query.to,
    q: query.q,
    [PAGE_PARAM]: query.page,
  });
}

// --- status change -------------------------------------------------------------

/**
 * `from` is the status staff saw on screen: if the order changed meanwhile,
 * the update matches no row and nothing happens.
 */
export const orderStatusChangeSchema = z
  .object({
    orderId: idSchema,
    from: z.enum(ORDER_STATUSES),
    to: z.enum(ORDER_STATUSES),
    courierName: optionalText(LIMITS.COURIER_NAME_MAX),
    trackingNumber: optionalText(LIMITS.TRACKING_NUMBER_MAX),
    reason: optionalText(LIMITS.NOTE_MAX),
  })
  .superRefine((value, ctx) => {
    const require = (field: "courierName" | "trackingNumber" | "reason") => {
      if (value[field] === null) {
        ctx.addIssue({ code: "custom", path: [field], message: MESSAGES.required });
      }
    };
    if (value.to === "SHIPPED") {
      require("courierName");
      require("trackingNumber");
    }
    if (value.to === "CANCELLED") require("reason");
  });
export type OrderStatusChange = z.output<typeof orderStatusChangeSchema>;

export const orderNoteSchema = z.object({
  orderId: idSchema,
  internalNote: optionalText(LIMITS.INTERNAL_NOTE_MAX),
});
export type OrderNote = z.output<typeof orderNoteSchema>;

export const codCollectedSchema = z.object({
  orderId: idSchema,
  collected: z.enum(["da", "ne"]).transform((v) => v === "da"),
});
export type CodCollected = z.output<typeof codCollectedSchema>;

// --- returns -------------------------------------------------------------------

export const RETURN_MESSAGES = {
  nothingSelected: "Unesite količinu za barem jedan artikal",
} as const;

export const recordReturnSchema = z.object({
  orderId: idSchema,
  items: z
    .array(
      z.object({
        orderItemId: idSchema,
        quantity: z.coerce.number().int().min(0).max(LIMITS.QUANTITY_MAX),
        condition: z.enum(RETURN_CONDITIONS),
        /** Units still returnable when the form was shown (rejects double submits). */
        seenReturnable: z.coerce.number().int().min(0).max(LIMITS.QUANTITY_MAX),
      }),
    )
    .max(LIMITS.CART_LINES_MAX * LIMITS.QUANTITY_MAX)
    .transform((items) => items.filter((item) => item.quantity > 0))
    .refine((items) => items.length > 0, { error: RETURN_MESSAGES.nothingSelected }),
  reason: z.enum(EXCHANGE_REASONS),
  refundMethod: z.enum(REFUND_METHODS),
  includeShipping: checkboxSchema,
  internalNote: optionalText(LIMITS.INTERNAL_NOTE_MAX),
});
export type RecordReturn = z.output<typeof recordReturnSchema>;

/**
 * Per-item fields are named `kolicina:<id>`, `stanje:<id>`, `moguce:<id>`;
 * the browser and the server build the schema input with the same function.
 */
export function returnFormInput(form: FormData): Record<string, unknown> {
  const items = [...form.keys()]
    .filter((name) => name.startsWith("kolicina:"))
    .map((name) => {
      const orderItemId = name.slice("kolicina:".length);
      return {
        orderItemId,
        quantity: form.get(name),
        condition: form.get(`stanje:${orderItemId}`) ?? undefined,
        seenReturnable: form.get(`moguce:${orderItemId}`) ?? undefined,
      };
    });
  return { ...Object.fromEntries(form), items };
}
