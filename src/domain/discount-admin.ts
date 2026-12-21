/**
 * Admin views of discounts and bundles (pure): phase for the overview, price
 * preview and bundle saving. Prices always come from the pricing module.
 */
import {
  bestDiscountFor,
  discountCovers,
  discountedUnitPrice,
  isDiscountActive,
  type Discount,
} from "./pricing";

/** ACTIVE = applies right now; WAITING = weekly discount on another day of the week. */
export type DiscountPhase = "ACTIVE" | "WAITING" | "SCHEDULED" | "EXPIRED" | "OFF";

export const DISCOUNT_PHASE_LABELS: Record<DiscountPhase, string> = {
  ACTIVE: "Aktivno",
  WAITING: "Čeka svoj dan",
  SCHEDULED: "Zakazano",
  EXPIRED: "Isteklo",
  OFF: "Isključeno",
};

/** An ended period wins over the switch, so old discounts always land in "Isteklo". */
export function discountPhase(discount: Discount, now: Date): DiscountPhase {
  if (discount.endsAt !== null && discount.endsAt.getTime() <= now.getTime()) return "EXPIRED";
  if (!discount.active) return "OFF";
  if (discount.startsAt !== null && discount.startsAt.getTime() > now.getTime()) return "SCHEDULED";
  return isDiscountActive(discount, now) ? "ACTIVE" : "WAITING";
}

/** Same phases for anything with an on/off switch and a period (bundles, sections). */
export function periodPhase(
  item: { active: boolean; startsAt: Date | null; endsAt: Date | null },
  now: Date,
): Exclude<DiscountPhase, "WAITING"> {
  if (item.endsAt !== null && item.endsAt.getTime() <= now.getTime()) return "EXPIRED";
  if (!item.active) return "OFF";
  if (item.startsAt !== null && item.startsAt.getTime() > now.getTime()) return "SCHEDULED";
  return "ACTIVE";
}

export type PreviewProduct = {
  productId: string;
  name: string;
  categoryIds: readonly string[];
  price: number;
};

export type DiscountPreviewRow = {
  productId: string;
  name: string;
  price: number;
  /** Price with this discount; null when it would not lower the price. */
  discounted: number | null;
  /** Label of another discount, active now, that is at least as good (it would win). */
  betterLabel: string | null;
};

/** Products the discount covers and what it does to their price while it is active. */
export function discountPreview(
  discount: Discount,
  products: readonly PreviewProduct[],
  others: readonly Discount[],
  now: Date,
): DiscountPreviewRow[] {
  return products
    .filter((p) => discountCovers(discount, p.productId, p.categoryIds))
    .map((p) => {
      const discounted = discountedUnitPrice(p.price, discount);
      const best = bestDiscountFor(
        { productId: p.productId, categoryIds: p.categoryIds, unitPrice: p.price },
        others.filter((o) => o.id !== discount.id),
        now,
      );
      const better = best !== null && (discounted === null || best.finalUnitPrice <= discounted);
      return {
        productId: p.productId,
        name: p.name,
        price: p.price,
        discounted,
        betterLabel: better ? best.discount.label : null,
      };
    });
}

/** Sum of the items' regular prices and the saving (≤ 0 = the package price makes no sense). */
export function bundleSaving(
  items: readonly { price: number; quantity: number }[],
  bundlePrice: number,
): { sum: number; saving: number } {
  const sum = items.reduce((total, item) => total + item.price * item.quantity, 0);
  return { sum, saving: sum - bundlePrice };
}
