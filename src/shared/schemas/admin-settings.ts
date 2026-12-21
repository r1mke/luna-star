/** Admin → Postavke. Money is typed in KM and becomes feninga here. */
import { LIMITS } from "@/shared/limits";
import { parseKM } from "@/shared/money-input";
import { isTrackingTemplate } from "@/shared/tracking";
import { MESSAGES, z } from "@/shared/validation/messages";

import { emailSchema, normalizeBaPhone } from "./common";
import { requiredText } from "./admin-common";

export const SETTINGS_MESSAGES = {
  amount: "Unesite iznos u KM, npr. 10 ili 10,50",
  feeMax: "Najviše 100,00 KM",
  amountTooBig: "Iznos je prevelik",
  threshold: "Unesite iznos veći od 0 ili ostavite prazno",
  trackingUrl: "Unesite https adresu koja sadrži {{trackingNumber}}",
} as const;

/** KM text → feninga; adds an issue instead of returning a value when it is not an amount. */
const kmSchema = (max: number, maxMessage: string) =>
  z
    .string()
    .trim()
    .min(1)
    .max(20)
    .transform((text, ctx) => {
      const amount = parseKM(text);
      if (amount === null || amount > max) {
        const message = amount === null ? SETTINGS_MESSAGES.amount : maxMessage;
        ctx.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return amount;
    });

const wholeNumber = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .regex(/^\d{1,6}$/, { error: MESSAGES.invalidNumber })
    .transform(Number)
    .pipe(z.number().int().min(min).max(max));

export const settingsFormSchema = z.object({
  kakanjFee: kmSchema(LIMITS.SHIPPING_FEE_MAX, SETTINGS_MESSAGES.feeMax),
  bihFee: kmSchema(LIMITS.SHIPPING_FEE_MAX, SETTINGS_MESSAGES.feeMax),
  /** Empty = free shipping by amount is off. */
  freeShippingThreshold: z
    .string()
    .trim()
    .max(20)
    .transform((text, ctx) => {
      if (text === "") return null;
      const amount = parseKM(text);
      if (amount === null || amount === 0 || amount > LIMITS.PRICE_MAX) {
        const message =
          amount !== null && amount > 0
            ? SETTINGS_MESSAGES.amountTooBig
            : SETTINGS_MESSAGES.threshold;
        ctx.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return amount;
    }),
  courierName: requiredText(LIMITS.COURIER_NAME_MAX),
  trackingUrl: z
    .string()
    .trim()
    .max(LIMITS.URL_MAX)
    .refine((v) => v === "" || isTrackingTemplate(v), { error: SETTINGS_MESSAGES.trackingUrl }),
  stockLowThreshold: wholeNumber(0, LIMITS.STOCK_LOW_THRESHOLD_MAX),
  exchangeWindowDays: wholeNumber(LIMITS.EXCHANGE_WINDOW_DAYS_MIN, LIMITS.EXCHANGE_WINDOW_DAYS_MAX),
  shopName: requiredText(LIMITS.PERSON_NAME_MAX),
  shopStreet: requiredText(LIMITS.ADDRESS_MAX),
  shopPostalCode: requiredText(LIMITS.POSTAL_CODE_MAX),
  shopCity: requiredText(LIMITS.CITY_NAME_MAX),
  /** Kept as typed: it is shown to customers in this form. */
  shopPhone: requiredText(LIMITS.PHONE_MAX).refine((v) => normalizeBaPhone(v) !== null, {
    error: MESSAGES.invalidPhone,
  }),
  shopHours: requiredText(LIMITS.SHOP_HOURS_MAX),
  /** Empty = no admin notifications. */
  adminEmail: z
    .string()
    .trim()
    .transform((text, ctx) => {
      if (text === "") return "";
      const parsed = emailSchema.safeParse(text);
      if (parsed.success) return parsed.data;
      ctx.addIssue({ code: "custom", message: MESSAGES.invalidEmail });
      return z.NEVER;
    }),
});
export type SettingsFormValues = z.output<typeof settingsFormSchema>;
export type SettingsField = keyof SettingsFormValues;
