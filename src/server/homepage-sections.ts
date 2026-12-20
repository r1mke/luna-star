/**
 * Pure homepage section selection: which stored sections are visible at
 * `now` and with what (validated) config. No I/O; `homepage.ts` loads the
 * rows and resolves products, categories and bundles.
 */
import { isDiscountActive, isWithinWindow, type Discount } from "@/domain";
import {
  bundlesConfigSchema,
  categoriesConfigSchema,
  heroConfigSchema,
  normalizeProductGridConfig,
  productGridConfigSchema,
  promoBannerConfigSchema,
  promoBarConfigSchema,
  trustBarConfigSchema,
} from "@/shared/schemas/homepage";
import type { z } from "@/shared/validation/messages";

export type SectionRow = {
  id: string;
  type: string;
  title: string | null;
  position: number;
  enabled: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  config: unknown;
  discountId: string | null;
};

export type VisibleSection =
  | {
      id: string;
      type: "PROMO_BAR";
      title: string | null;
      config: z.infer<typeof promoBarConfigSchema>;
    }
  | { id: string; type: "HERO"; title: string | null; config: z.infer<typeof heroConfigSchema> }
  | {
      id: string;
      type: "CATEGORIES";
      title: string | null;
      config: z.infer<typeof categoriesConfigSchema>;
    }
  | {
      id: string;
      type: "PRODUCT_GRID";
      title: string | null;
      config: z.infer<typeof productGridConfigSchema>;
    }
  | {
      id: string;
      type: "PROMO_BANNER";
      title: string | null;
      config: z.infer<typeof promoBannerConfigSchema>;
    }
  | {
      id: string;
      type: "BUNDLES";
      title: string | null;
      config: z.infer<typeof bundlesConfigSchema>;
    }
  | {
      id: string;
      type: "TRUST_BAR";
      title: string | null;
      config: z.infer<typeof trustBarConfigSchema>;
    };

function parseConfig(type: string, config: unknown) {
  switch (type) {
    case "PROMO_BAR":
      return promoBarConfigSchema.safeParse(config);
    case "HERO":
      return heroConfigSchema.safeParse(config);
    case "CATEGORIES":
      return categoriesConfigSchema.safeParse(config);
    case "PRODUCT_GRID":
      return productGridConfigSchema.safeParse(normalizeProductGridConfig(config));
    case "PROMO_BANNER":
      return promoBannerConfigSchema.safeParse(config);
    case "BUNDLES":
      return bundlesConfigSchema.safeParse(config ?? {});
    case "TRUST_BAR":
      return trustBarConfigSchema.safeParse(config);
    default:
      return null;
  }
}

/**
 * Sections visible at `now`, by position: enabled, inside [startsAt, endsAt),
 * a PROMO_BANNER tied to a discount only while that discount is active (a
 * discount missing from `discounts` — deleted or ended — hides it). Unknown
 * types and invalid configs are skipped.
 */
export function selectVisibleSections(
  rows: readonly SectionRow[],
  discounts: readonly Discount[],
  now: Date,
): VisibleSection[] {
  const out: VisibleSection[] = [];
  const sorted = [...rows].sort((a, b) => a.position - b.position || (a.id < b.id ? -1 : 1));
  for (const row of sorted) {
    if (!row.enabled || !isWithinWindow(now, row.startsAt, row.endsAt)) continue;
    if (row.type === "PROMO_BANNER" && row.discountId) {
      const discount = discounts.find((d) => d.id === row.discountId);
      if (!discount || !isDiscountActive(discount, now)) continue;
    }
    const parsed = parseConfig(row.type, row.config);
    if (!parsed?.success) continue;
    out.push({
      id: row.id,
      type: row.type,
      title: row.title,
      config: parsed.data,
    } as VisibleSection);
  }
  return out;
}
