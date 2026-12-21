/**
 * `HomepageSection.config` shapes per section type. The shop parses stored
 * configs with `safeParse` (a broken section is skipped, never a 500); the
 * admin editor (phase 4) validates with the same schemas before saving.
 */
import { LIMITS } from "@/shared/limits";
import { z } from "@/shared/validation/messages";

const text = (max: number) => z.string().trim().min(1).max(max);
/** Internal path: one leading slash; no "//host", backslash, spaces or control characters. */
const isInternalPath = (v: string) => /^\/(?![/\\])[^\\\p{C}\s]*$/u.test(v);
/** Internal path ("/akcija") or absolute https URL. Never `javascript:`, `data:` or http. */
export const safeHrefSchema = z
  .string()
  .trim()
  .max(LIMITS.URL_MAX)
  .refine((v) => isInternalPath(v) || (/^https:\/\/[^\\\p{C}\s]+$/iu.test(v) && URL.canParse(v)), {
    error: "Link mora početi sa / ili https://",
  });
const href = safeHrefSchema;
/** Only our own images: next/image serves local files and the configured Cloudinary account. */
export const safeImageUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(LIMITS.URL_MAX)
  .refine((v) => isInternalPath(v) || /^https:\/\/res\.cloudinary\.com\/[^\\\p{C}\s]+$/u.test(v), {
    error: "Dodajte fotografiju preko dugmeta za upload",
  });
const imageUrl = safeImageUrlSchema;

export const HERO_MAX_SLIDES = 5;
export const PRODUCT_GRID_MAX = 24;

export const promoBarConfigSchema = z.object({
  messages: z.array(text(120)).min(1).max(5),
});

export const heroSlideSchema = z.object({
  /** Short line above the headline, e.g. "Praznična rasprodaja · 23.–26.12.". */
  eyebrow: text(80).optional(),
  title: text(LIMITS.HOMEPAGE_TITLE_MAX),
  subtitle: text(300).optional(),
  ctaLabel: text(40).optional(),
  ctaHref: href.optional(),
  secondaryCtaLabel: text(40).optional(),
  secondaryCtaHref: href.optional(),
  imageDesktop: imageUrl,
  imageMobile: imageUrl.optional(),
  imageAlt: z.string().trim().max(LIMITS.IMAGE_ALT_MAX).optional(),
});
export type HeroSlide = z.infer<typeof heroSlideSchema>;

export const heroConfigSchema = z.object({
  slides: z.array(heroSlideSchema).min(1).max(HERO_MAX_SLIDES),
});

export const categoriesConfigSchema = z.object({
  categorySlugs: z.array(z.string().trim().min(1).max(LIMITS.SLUG_MAX)).min(1).max(12),
});

export const productGridConfigSchema = z.discriminatedUnion("source", [
  z.object({
    // "on_sale" is accepted as an alias of "sale".
    source: z.enum(["new", "sale", "featured"]),
    limit: z.number().int().min(1).max(PRODUCT_GRID_MAX).default(8),
  }),
  z.object({
    source: z.literal("category"),
    categorySlug: z.string().trim().min(1).max(LIMITS.SLUG_MAX),
    limit: z.number().int().min(1).max(PRODUCT_GRID_MAX).default(8),
  }),
  z.object({
    source: z.literal("manual"),
    productIds: z.array(z.string().min(1).max(64)).min(1).max(PRODUCT_GRID_MAX),
    limit: z.number().int().min(1).max(PRODUCT_GRID_MAX).default(8),
  }),
]);

export const promoBannerConfigSchema = z.object({
  eyebrow: text(80).optional(),
  text: text(300),
  ctaLabel: text(40).optional(),
  ctaHref: href.optional(),
});

export const bundlesConfigSchema = z.object({
  limit: z.number().int().min(1).max(6).default(3),
});

export const TRUST_ICONS = ["truck", "cash", "exchange", "store"] as const;

export const trustBarConfigSchema = z.object({
  items: z
    .array(
      z.object({
        icon: z.enum(TRUST_ICONS).optional().catch(undefined),
        text: text(80),
        description: text(200).optional(),
      }),
    )
    .min(1)
    .max(6),
});

/** Normalizes legacy/alias values before validation. */
export function normalizeProductGridConfig(raw: unknown): unknown {
  if (raw && typeof raw === "object" && (raw as { source?: unknown }).source === "on_sale") {
    return { ...(raw as object), source: "sale" };
  }
  return raw;
}
