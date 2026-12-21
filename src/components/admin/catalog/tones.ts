import type { DiscountPhase } from "@/domain/discount-admin";
import type { ProductStatus } from "@/shared/schemas/product-admin";

import type { Tone } from "./page-shell";

/** Colours of status labels; usable from server and client components. */
export const PRODUCT_STATUS_TONES: Record<ProductStatus, Tone> = {
  DRAFT: "wait",
  PUBLISHED: "good",
  ARCHIVED: "off",
};

export const PHASE_TONES: Record<DiscountPhase, Tone> = {
  ACTIVE: "good",
  WAITING: "wait",
  SCHEDULED: "wait",
  EXPIRED: "off",
  OFF: "off",
};
