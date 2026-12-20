/**
 * Cart and checkout schemas, shared by the checkout form (zodResolver) and the
 * server actions (`schema.parse` before anything else).
 *
 * The client only ever sends variant ids, quantities and customer data. Prices
 * are never accepted: unknown keys (e.g. a forged `price` or `total`) are
 * stripped by zod's default object parsing. `expectedTotal` is only a
 * "what the customer saw" check; the server never charges it.
 */
import { LIMITS } from "@/shared/limits";
import { MESSAGES, z } from "@/shared/validation/messages";

import { emailSchema, noteSchema, personNameSchema, phoneBaSchema } from "./common";

export const CHECKOUT_MESSAGES = {
  cityRequired: "Odaberite grad",
  termsRequired: "Za narudžbu morate prihvatiti uslove korištenja",
  emptyCart: "Korpa je prazna",
} as const;

/** Ids are cuids; the bound only keeps garbage out. */
const idSchema = z.string().trim().min(1).max(64);

export const cartLineSchema = z.object({
  variantId: idSchema,
  quantity: z.number().int().min(1).max(LIMITS.QUANTITY_MAX),
});

/** Each variant at most once (the cart store merges duplicates), so per-line limits hold. */
const uniqueVariants = (lines: readonly { variantId: string }[]) =>
  new Set(lines.map((l) => l.variantId)).size === lines.length;

export const cartLinesSchema = z
  .array(cartLineSchema)
  .min(1, { error: CHECKOUT_MESSAGES.emptyCart })
  .max(LIMITS.CART_LINES_MAX)
  .refine(uniqueVariants, { error: MESSAGES.invalid });

/** Request to price a cart (cart page, checkout summary). */
export const priceCartRequestSchema = z.object({
  lines: z
    .array(cartLineSchema)
    .max(LIMITS.CART_LINES_MAX)
    .refine(uniqueVariants, { error: MESSAGES.invalid }),
  cityId: idSchema.optional(),
});

export const checkoutFormSchema = z.object({
  fullName: personNameSchema,
  email: emailSchema,
  phone: phoneBaSchema,
  street: z.string().trim().min(1).max(LIMITS.ADDRESS_MAX),
  cityId: z
    .string({ error: CHECKOUT_MESSAGES.cityRequired })
    .trim()
    .min(1, { error: CHECKOUT_MESSAGES.cityRequired })
    .max(64, { error: MESSAGES.invalidOption }),
  note: noteSchema,
  acceptTerms: z
    .boolean({ error: CHECKOUT_MESSAGES.termsRequired })
    .refine((v) => v, { error: CHECKOUT_MESSAGES.termsRequired }),
  createAccount: z.boolean().default(false),
  /** Honeypot: hidden from people, bots fill it. Non-empty → fake success, no order. */
  hp: z.string().max(500).optional(),
});

export const placeOrderSchema = checkoutFormSchema.extend({
  lines: cartLinesSchema,
  /** Total (feninga) the customer saw; a mismatch returns PRICE_CHANGED instead of an order. */
  expectedTotal: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
});

export type CartLineInput = z.output<typeof cartLineSchema>;
export type CheckoutFormInput = z.input<typeof checkoutFormSchema>;
export type CheckoutFormValues = z.output<typeof checkoutFormSchema>;
export type PlaceOrderInput = z.input<typeof placeOrderSchema>;
export type PlaceOrderValues = z.output<typeof placeOrderSchema>;

/** Whether the honeypot was filled (bot). */
export const isHoneypotFilled = (values: { hp?: string }) => (values.hp ?? "").trim().length > 0;
