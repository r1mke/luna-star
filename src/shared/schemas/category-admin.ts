/** Category, size system, size and colour admin input. */
import { LIMITS } from "@/shared/limits";
import { z } from "@/shared/validation/messages";

import { idSchema, optionalText, requiredText, slugFieldSchema } from "./admin-common";
import { safeImageUrlSchema } from "./homepage";

const emptyToNull = z.literal("").transform(() => null);
/** "" (nothing selected) → null. */
export const optionalId = emptyToNull.or(idSchema);
/** "" (no image) → null. */
export const optionalImageUrl = emptyToNull.or(safeImageUrlSchema);

export const categoryFormSchema = z.object({
  name: requiredText(LIMITS.CATEGORY_NAME_MAX),
  slug: slugFieldSchema,
  parentId: optionalId,
  description: optionalText(LIMITS.DESCRIPTION_MAX),
  seoTitle: optionalText(LIMITS.SEO_TITLE_MAX),
  seoDescription: optionalText(LIMITS.SEO_DESCRIPTION_MAX),
  imageUrl: optionalImageUrl,
  isVisible: z.boolean(),
  exchangeable: z.boolean(),
  sizeSystemId: optionalId,
});
export type CategoryFormInput = z.input<typeof categoryFormSchema>;
export type CategoryFormData = z.output<typeof categoryFormSchema>;
export const categoryUpdateSchema = categoryFormSchema.extend({ id: idSchema });

export const sizeSystemFormSchema = z.object({ name: requiredText(LIMITS.SIZE_SYSTEM_NAME_MAX) });
export const sizeSystemUpdateSchema = sizeSystemFormSchema.extend({ id: idSchema });

export const sizeFormSchema = z.object({ label: requiredText(LIMITS.SIZE_LABEL_MAX) });
export const sizeCreateSchema = sizeFormSchema.extend({ systemId: idSchema });
export const sizeUpdateSchema = sizeFormSchema.extend({ id: idSchema });

export const colorFormSchema = z.object({
  name: requiredText(LIMITS.COLOR_NAME_MAX).refine((v) => /[\p{L}\p{N}]/u.test(v)),
  hex: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, { error: "Boja u obliku #RRGGBB, npr. #16213A" })
    .transform((v) => v.toUpperCase()),
});
export type ColorFormInput = z.input<typeof colorFormSchema>;
export const colorUpdateSchema = colorFormSchema.extend({ id: idSchema });
