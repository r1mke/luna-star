/** Discount, bundle and banned-word admin input. */
import { foldSearchText } from "@/domain/search-text";
import { DISCOUNT_KINDS, DISCOUNT_SCOPES, DISCOUNT_VALUE_TYPES } from "@/domain/types";
import { LIMITS } from "@/shared/limits";
import { MESSAGES, z } from "@/shared/validation/messages";

import {
  PERIOD_ERROR,
  idSchema,
  kmPriceSchema,
  localDateTimeSchema,
  periodIsValid,
  requiredText,
  slugFieldSchema,
} from "./admin-common";
import { optionalImageUrl } from "./category-admin";

const uniqueIds = z
  .array(idSchema)
  .max(500)
  .transform((ids) => [...new Set(ids)]);

const PERCENT_ERROR = `Unesite cijeli broj od ${LIMITS.DISCOUNT_PERCENT_MIN} do ${LIMITS.DISCOUNT_PERCENT_MAX}`;

/** Percentage or feninga; a string is the error message. */
function parseDiscountValue(valueType: "PERCENT" | "FIXED", raw: string): number | string {
  if (valueType === "PERCENT") {
    const percent = /^\d{1,3}$/.test(raw) ? Number(raw) : 0;
    const ok = percent >= LIMITS.DISCOUNT_PERCENT_MIN && percent <= LIMITS.DISCOUNT_PERCENT_MAX;
    return ok ? percent : PERCENT_ERROR;
  }
  const amount = kmPriceSchema.safeParse(raw);
  return amount.success ? amount.data : (amount.error.issues[0]?.message ?? MESSAGES.invalid);
}

/**
 * `value` is a whole percentage or an amount in KM, depending on `valueType`.
 * Fields that don't apply to the chosen kind/scope are dropped, so a stale
 * selection hidden in the form is never saved.
 */
export const discountFormSchema = z
  .object({
    label: requiredText(LIMITS.DISCOUNT_LABEL_MAX),
    kind: z.enum(DISCOUNT_KINDS),
    valueType: z.enum(DISCOUNT_VALUE_TYPES),
    value: requiredText(20),
    scope: z.enum(DISCOUNT_SCOPES),
    categoryIds: uniqueIds,
    productIds: uniqueIds,
    startsAt: localDateTimeSchema,
    endsAt: localDateTimeSchema,
    /** ISO weekdays, 1 = Monday. */
    weekdays: z
      .array(z.number().int().min(1).max(7))
      .transform((days) => [...new Set(days)].sort((a, b) => a - b)),
    active: z.boolean(),
  })
  .refine(periodIsValid, PERIOD_ERROR)
  .transform((data, ctx) => {
    const fail = (field: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [field], message });
    const value = parseDiscountValue(data.valueType, data.value);
    if (typeof value === "string") fail("value", value);
    if (data.kind === "WEEKLY" && data.weekdays.length === 0) {
      fail("weekdays", "Odaberite bar jedan dan");
    }
    if (data.scope === "CATEGORIES" && data.categoryIds.length === 0) {
      fail("categoryIds", "Odaberite bar jednu kategoriju");
    }
    if (data.scope === "PRODUCTS" && data.productIds.length === 0) {
      fail("productIds", "Odaberite bar jedan proizvod");
    }
    return {
      ...data,
      value: typeof value === "string" ? 0 : value,
      weekdays: data.kind === "WEEKLY" ? data.weekdays : [],
      categoryIds: data.scope === "CATEGORIES" ? data.categoryIds : [],
      productIds: data.scope === "PRODUCTS" ? data.productIds : [],
    };
  });
export type DiscountFormInput = z.input<typeof discountFormSchema>;
export type DiscountFormData = z.output<typeof discountFormSchema>;

export const activeSchema = z.object({ id: idSchema, active: z.boolean() });

export const bundleFormSchema = z
  .object({
    name: requiredText(LIMITS.BUNDLE_NAME_MAX),
    slug: slugFieldSchema,
    description: z.string().trim().max(LIMITS.DESCRIPTION_MAX),
    price: kmPriceSchema,
    imageUrl: optionalImageUrl,
    active: z.boolean(),
    startsAt: localDateTimeSchema,
    endsAt: localDateTimeSchema,
    items: z
      .array(
        z.object({
          productId: idSchema,
          quantity: z.number().int().min(1).max(LIMITS.QUANTITY_MAX),
        }),
      )
      .min(2, { error: "Komplet mora imati bar 2 različita proizvoda" })
      .max(LIMITS.BUNDLE_ITEMS_MAX)
      .refine((items) => new Set(items.map((i) => i.productId)).size === items.length, {
        error: "Isti proizvod je dodan više puta; povećajte količinu",
      }),
  })
  .refine(periodIsValid, PERIOD_ERROR);
export type BundleFormInput = z.input<typeof bundleFormSchema>;
export type BundleFormData = z.output<typeof bundleFormSchema>;

/** Stored lower-case (DB CHECK); must contain a letter or digit, otherwise it matches nothing. */
export const bannedWordSchema = z.object({
  word: requiredText(LIMITS.BANNED_WORD_MAX)
    .transform((v) => v.toLowerCase().replace(/\s+/g, " "))
    .refine((v) => foldSearchText(v) !== "", { error: "Unesite riječ sa slovima ili brojevima" }),
});
export const bannedWordUpdateSchema = bannedWordSchema.extend({ id: idSchema });
