/** Admin → Kupci: list filters, flag and block forms. */
import { LIMITS } from "@/shared/limits";
import { MESSAGES, z } from "@/shared/validation/messages";

import {
  adminHref,
  idSchema,
  optionalText,
  PAGE_PARAM,
  pageParam,
  searchSchema,
  urlParam,
  type RawSearchParams,
} from "./admin-common";

export const CUSTOMER_FILTERS = ["oznaceni", "blokirani", "osoblje"] as const;
export type CustomerFilter = (typeof CUSTOMER_FILTERS)[number];
export const CUSTOMER_FILTER_LABELS: Record<CustomerFilter, string> = {
  oznaceni: "Označeni",
  blokirani: "Blokirani",
  osoblje: "Osoblje",
};

export type CustomerListQuery = { filter: CustomerFilter | null; q: string | null; page: number };

export function parseCustomerListQuery(params: RawSearchParams): CustomerListQuery {
  return {
    filter: urlParam(params, "prikaz", z.enum(CUSTOMER_FILTERS)),
    q: urlParam(params, "q", searchSchema),
    page: pageParam(params),
  };
}

export function customerListHref(query: Partial<CustomerListQuery>): string {
  return adminHref("/admin/kupci", {
    prikaz: query.filter,
    q: query.q,
    [PAGE_PARAM]: query.page,
  });
}

const yesNo = z.enum(["da", "ne"]).transform((v) => v === "da");

/** Flagging needs a reason; removing the flag does not. */
export const customerFlagSchema = z
  .object({ userId: idSchema, flagged: yesNo, reason: optionalText(LIMITS.NOTE_MAX) })
  .superRefine((value, ctx) => {
    if (value.flagged && value.reason === null) {
      ctx.addIssue({ code: "custom", path: ["reason"], message: MESSAGES.required });
    }
  });
export type CustomerFlag = z.output<typeof customerFlagSchema>;

export const customerBlockSchema = z.object({ userId: idSchema, blocked: yesNo });
export type CustomerBlock = z.output<typeof customerBlockSchema>;
