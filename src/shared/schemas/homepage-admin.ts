/** Homepage section editor input. `config` uses the same schemas the shop reads it with. */
import { LIMITS } from "@/shared/limits";
import { z } from "@/shared/validation/messages";

import {
  PERIOD_ERROR,
  idSchema,
  localDateTimeSchema,
  nullableText,
  periodIsValid,
} from "./admin-common";
import { optionalId } from "./category-admin";
import {
  bundlesConfigSchema,
  categoriesConfigSchema,
  heroConfigSchema,
  productGridConfigSchema,
  promoBannerConfigSchema,
  promoBarConfigSchema,
  trustBarConfigSchema,
} from "./homepage";

export const SECTION_TYPES = [
  "PROMO_BAR",
  "HERO",
  "CATEGORIES",
  "PRODUCT_GRID",
  "PROMO_BANNER",
  "BUNDLES",
  "TRUST_BAR",
] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

export const SECTION_TYPE_LABELS: Record<SectionType, string> = {
  PROMO_BAR: "Promo traka",
  HERO: "Hero baner",
  CATEGORIES: "Kategorije",
  PRODUCT_GRID: "Mreža proizvoda",
  PROMO_BANNER: "Akcijski baner",
  BUNDLES: "Kompleti",
  TRUST_BAR: "Traka povjerenja",
};

/** Drops empty strings from objects (an untouched optional field), at any depth. */
export function stripEmpty(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripEmpty);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, v]) => !(typeof v === "string" && v.trim() === ""))
      .map(([k, v]) => [k, stripEmpty(v)]),
  );
}

const section = <T extends SectionType, C extends z.ZodType>(type: T, config: C) =>
  z.object({
    type: z.literal(type),
    title: nullableText(LIMITS.HOMEPAGE_TITLE_MAX),
    enabled: z.boolean(),
    startsAt: localDateTimeSchema,
    endsAt: localDateTimeSchema,
    /** Only a PROMO_BANNER may follow a discount; ignored for other types. */
    discountId: optionalId.transform((id) => (type === "PROMO_BANNER" ? id : null)),
    config: z.preprocess(stripEmpty, config),
  });

export const sectionFormSchema = z
  .discriminatedUnion("type", [
    section("PROMO_BAR", promoBarConfigSchema),
    section("HERO", heroConfigSchema),
    section("CATEGORIES", categoriesConfigSchema),
    section("PRODUCT_GRID", productGridConfigSchema),
    section("PROMO_BANNER", promoBannerConfigSchema),
    section("BUNDLES", bundlesConfigSchema),
    section("TRUST_BAR", trustBarConfigSchema),
  ])
  .refine(periodIsValid, PERIOD_ERROR);
export type SectionFormData = z.output<typeof sectionFormSchema>;

/** What the editor holds; `config` is validated by the schema of its type. */
export type SectionFormInput = {
  type: SectionType;
  title: string;
  enabled: boolean;
  startsAt: string;
  endsAt: string;
  discountId: string;
  config: Record<string, unknown>;
};

export const sectionUpdateSchema = z.object({ id: idSchema, section: sectionFormSchema });
export const sectionPreviewSchema = z.object({
  id: idSchema.nullable(),
  section: sectionFormSchema,
});
export const sectionEnabledSchema = z.object({ id: idSchema, enabled: z.boolean() });

/** Starting config of a new section. */
export const EMPTY_SECTION_CONFIG: Record<SectionType, Record<string, unknown>> = {
  PROMO_BAR: { messages: [""] },
  HERO: { slides: [{ title: "", imageDesktop: "" }] },
  CATEGORIES: { categorySlugs: [] },
  PRODUCT_GRID: { source: "new", limit: 8 },
  PROMO_BANNER: { text: "" },
  BUNDLES: { limit: 3 },
  TRUST_BAR: { items: [{ icon: "truck", text: "" }] },
};

/**
 * Homepage configs reference categories by slug: when a slug changes, the
 * references must follow. Returns the same object when nothing changed.
 */
export function renameCategorySlug(config: unknown, from: string, to: string): unknown {
  if (config === null || typeof config !== "object") return config;
  const c = config as { categorySlugs?: unknown; categorySlug?: unknown };
  if (Array.isArray(c.categorySlugs) && c.categorySlugs.includes(from)) {
    return { ...c, categorySlugs: c.categorySlugs.map((s: unknown) => (s === from ? to : s)) };
  }
  return c.categorySlug === from ? { ...c, categorySlug: to } : config;
}
