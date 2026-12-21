/** Customer account forms: profile, password, addresses, wishlist. Used by forms and server. */
import { LIMITS } from "@/shared/limits";
import { z } from "@/shared/validation/messages";

import { AUTH_MESSAGES, passwordSchema } from "./auth";
import { CHECKOUT_MESSAGES } from "./checkout";
import { noteSchema, personNameSchema, phoneBaSchema } from "./common";

export const ACCOUNT_MESSAGES = {
  passwordUnchanged: "Nova lozinka mora biti drugačija od trenutne",
} as const;

/** Ids are cuids; the bound only keeps garbage out. */
export const accountIdSchema = z.string().trim().min(1).max(64);

/** Order number as shown to customers, e.g. MS-000123. */
export const orderNumberSchema = z
  .string()
  .max(LIMITS.ORDER_NUMBER_MAX)
  .regex(/^MS-\d{6,13}$/);

export const profileSchema = z.object({
  name: personNameSchema,
  phone: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    phoneBaSchema.optional(),
  ),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(LIMITS.PASSWORD_MAX),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1).max(LIMITS.PASSWORD_MAX),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    error: AUTH_MESSAGES.passwordsDontMatch,
    path: ["confirmPassword"],
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    error: ACCOUNT_MESSAGES.passwordUnchanged,
    path: ["newPassword"],
  });

export const addressSchema = z.object({
  fullName: personNameSchema,
  phone: phoneBaSchema,
  street: z.string().trim().min(1).max(LIMITS.ADDRESS_MAX),
  cityId: z
    .string({ error: CHECKOUT_MESSAGES.cityRequired })
    .trim()
    .min(1, { error: CHECKOUT_MESSAGES.cityRequired })
    .max(64),
  note: noteSchema,
  isDefault: z.boolean().default(false),
});

/** Idempotent: the client says the wanted state, not "toggle". */
export const setWishlistSchema = z.object({
  productId: accountIdSchema,
  wished: z.boolean(),
});

export type ProfileInput = z.input<typeof profileSchema>;
export type ProfileValues = z.output<typeof profileSchema>;
export type ChangePasswordInput = z.input<typeof changePasswordSchema>;
export type ChangePasswordValues = z.output<typeof changePasswordSchema>;
export type AddressInput = z.input<typeof addressSchema>;
export type AddressValues = z.output<typeof addressSchema>;
