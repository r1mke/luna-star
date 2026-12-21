/** Product admin input, shared by the forms and the server actions. */
import { LIMITS } from "@/shared/limits";
import { z } from "@/shared/validation/messages";

import {
  idSchema,
  kmPriceSchema,
  optionalText,
  requiredText,
  slugFieldSchema,
} from "./admin-common";

export const PRODUCT_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];
export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  DRAFT: "Nacrt",
  PUBLISHED: "Objavljen",
  ARCHIVED: "Arhiviran",
};

export const productFormSchema = z.object({
  name: requiredText(LIMITS.PRODUCT_NAME_MAX),
  slug: slugFieldSchema,
  description: z.string().trim().max(LIMITS.DESCRIPTION_MAX),
  categoryId: idSchema,
  sizeSystemId: idSchema,
  price: kmPriceSchema,
  isFeatured: z.boolean(),
  isNew: z.boolean(),
  composition: optionalText(LIMITS.COMPOSITION_MAX),
  careInstructions: optionalText(LIMITS.CARE_INSTRUCTIONS_MAX),
  seoTitle: optionalText(LIMITS.SEO_TITLE_MAX),
  seoDescription: optionalText(LIMITS.SEO_DESCRIPTION_MAX),
});
export type ProductFormInput = z.input<typeof productFormSchema>;
export type ProductFormData = z.output<typeof productFormSchema>;

export const productUpdateSchema = productFormSchema.extend({ id: idSchema });

export const productStatusSchema = z.object({ id: idSchema, status: z.enum(PRODUCT_STATUSES) });

export const productColorSchema = z.object({ productId: idSchema, colorId: idSchema });
export const productColorMoveSchema = productColorSchema.extend({
  direction: z.enum(["up", "down"]),
});
export const variantCreateSchema = productColorSchema.extend({ sizeId: idSchema });

/**
 * Stock edits carry the CHANGE (delta), never the resulting value: orders may
 * arrive between loading the page and saving it.
 */
export const stockChangesSchema = z.object({
  productId: idSchema,
  note: optionalText(LIMITS.NOTE_MAX),
  changes: z
    .array(
      z.object({
        variantId: idSchema,
        delta: z
          .number()
          .int()
          .min(-LIMITS.STOCK_MAX)
          .max(LIMITS.STOCK_MAX)
          .refine((d) => d !== 0),
      }),
    )
    .min(1)
    .max(500)
    .refine((list) => new Set(list.map((c) => c.variantId)).size === list.length),
});
export type StockChanges = z.output<typeof stockChangesSchema>;

export const imageAltSchema = z.object({
  id: idSchema,
  alt: z.string().trim().max(LIMITS.IMAGE_ALT_MAX),
});

export const pickerQuerySchema = z.object({
  q: z.string().trim().max(LIMITS.SEARCH_QUERY_MAX),
});

// --- list page URL state ----------------------------------------------------

export const PRODUCT_LIST_PAGE_SIZE = 20;

export type ProductListQuery = {
  q: string;
  status: ProductStatus | null;
  categoryId: string | null;
  lowStock: boolean;
  page: number;
};

type RawParams = Record<string, string | string[] | undefined>;

/** Invalid values fall back to defaults: a hand-edited link never breaks the page. */
export function parseProductListQuery(params: RawParams): ProductListQuery {
  const one = (key: string) => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const get = <T>(schema: z.ZodType<T>, key: string, fallback: T): T => {
    const parsed = schema.safeParse(one(key));
    return parsed.success ? parsed.data : fallback;
  };
  return {
    q: get(z.string().trim().max(LIMITS.SEARCH_QUERY_MAX), "q", ""),
    status: get<ProductStatus | null>(z.enum(PRODUCT_STATUSES), "status", null),
    categoryId: get<string | null>(idSchema, "kategorija", null),
    lowStock: one("zaliha") === "niska",
    page: get(z.coerce.number().int().min(1).max(10_000), "stranica", 1),
  };
}

export function productListHref(query: Partial<ProductListQuery>): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.status) params.set("status", query.status);
  if (query.categoryId) params.set("kategorija", query.categoryId);
  if (query.lowStock) params.set("zaliha", "niska");
  if (query.page && query.page > 1) params.set("stranica", String(query.page));
  const qs = params.toString();
  return qs ? `/admin/proizvodi?${qs}` : "/admin/proizvodi";
}
