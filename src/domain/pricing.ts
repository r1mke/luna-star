/**
 * Cart pricing: discounts and bundles. Pure; the caller loads data and passes
 * `now`. See README.md in this folder for the rules in prose.
 */
import { DomainError } from "./errors";
import { applyFixed, applyPercent, assertAmount, assertQuantity, percentOff } from "./money";
import { isWithinWindow, sarajevoWeekday } from "./time";
import type { DiscountKind, DiscountScope, DiscountValueType } from "./types";

export interface CartLine {
  variantId: string;
  productId: string;
  /** The product's categories AND all their ancestors (resolved by the caller). */
  categoryIds: readonly string[];
  unitPrice: number;
  quantity: number;
}

export interface Discount {
  id: string;
  label: string;
  kind: DiscountKind;
  valueType: DiscountValueType;
  /** PERCENT: integer 1–90. FIXED: feninga off the unit price. */
  value: number;
  scope: DiscountScope;
  categoryIds: readonly string[];
  productIds: readonly string[];
  startsAt: Date | null;
  endsAt: Date | null;
  /** ISO weekdays (1 = Mon ... 7 = Sun) in Europe/Sarajevo; used when kind = WEEKLY. */
  weekdays: readonly number[];
  active: boolean;
}

export interface BundleItem {
  productId: string;
  quantity: number;
}

export interface Bundle {
  id: string;
  name: string;
  /** Package price for ONE set. */
  price: number;
  active: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  items: readonly BundleItem[];
}

export interface AppliedDiscount {
  id: string;
  label: string;
}

export interface PricedLine {
  variantId: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  finalUnitPrice: number;
  /** Individual discount; always null for units consumed by a bundle. */
  appliedDiscount: AppliedDiscount | null;
  /** Set when these units were sold as part of a bundle. */
  bundleId: string | null;
  lineTotal: number;
}

export interface PricedCart {
  lines: PricedLine[];
  /** Sum of unitPrice × quantity, before any discount. */
  subtotal: number;
  discountTotal: number;
  /** Invariant: subtotal - discountTotal === itemsTotal. */
  itemsTotal: number;
}

export interface PricingInput {
  cart: readonly CartLine[];
  discounts: readonly Discount[];
  bundles: readonly Bundle[];
  now: Date;
}

// ---------------------------------------------------------------------------
// Discounts
// ---------------------------------------------------------------------------

/** Active flag, [startsAt, endsAt) window and, for WEEKLY, the Sarajevo weekday. */
export function isDiscountActive(discount: Discount, now: Date): boolean {
  if (!discount.active) return false;
  if (!isWithinWindow(now, discount.startsAt, discount.endsAt)) return false;
  if (discount.kind === "WEEKLY") {
    return discount.weekdays.includes(sarajevoWeekday(now));
  }
  return true;
}

/** Whether the discount's scope covers a product. */
export function discountCovers(
  discount: Discount,
  productId: string,
  categoryIds: readonly string[],
): boolean {
  switch (discount.scope) {
    case "ALL":
      return true;
    case "PRODUCTS":
      return discount.productIds.includes(productId);
    case "CATEGORIES":
      return categoryIds.some((id) => discount.categoryIds.includes(id));
  }
}

/**
 * Unit price after the discount, or null when the discount does not lower the
 * price to a positive amount (such discounts are ignored).
 */
export function discountedUnitPrice(unitPrice: number, discount: Discount): number | null {
  const result =
    discount.valueType === "PERCENT"
      ? applyPercent(unitPrice, discount.value)
      : applyFixed(unitPrice, discount.value);
  return result > 0 && result < unitPrice ? result : null;
}

export interface BestDiscount {
  discount: Discount;
  finalUnitPrice: number;
}

/**
 * The single most favourable discount for one product (lowest resulting unit
 * price). Discounts never stack. Ties go to the lexicographically lower id.
 */
export function bestDiscountFor(
  product: { productId: string; categoryIds: readonly string[]; unitPrice: number },
  discounts: readonly Discount[],
  now: Date,
): BestDiscount | null {
  assertAmount(product.unitPrice, "unitPrice");
  let best: BestDiscount | null = null;
  for (const discount of discounts) {
    if (!isDiscountActive(discount, now)) continue;
    if (!discountCovers(discount, product.productId, product.categoryIds)) continue;
    const finalUnitPrice = discountedUnitPrice(product.unitPrice, discount);
    if (finalUnitPrice === null) continue;
    if (
      best === null ||
      finalUnitPrice < best.finalUnitPrice ||
      (finalUnitPrice === best.finalUnitPrice && discount.id < best.discount.id)
    ) {
      best = { discount, finalUnitPrice };
    }
  }
  return best;
}

export interface ProductPriceDisplay {
  price: number;
  finalPrice: number;
  discountLabel: string | null;
  /** Rounded percentage saved, null when there is no discount. */
  percentOff: number | null;
}

/** Price shown on listings and product pages. Bundles are not considered. */
export function getProductPriceDisplay(
  product: { productId: string; categoryIds: readonly string[]; price: number },
  discounts: readonly Discount[],
  now: Date,
): ProductPriceDisplay {
  const best = bestDiscountFor(
    { productId: product.productId, categoryIds: product.categoryIds, unitPrice: product.price },
    discounts,
    now,
  );
  if (best === null) {
    return {
      price: product.price,
      finalPrice: product.price,
      discountLabel: null,
      percentOff: null,
    };
  }
  return {
    price: product.price,
    finalPrice: best.finalUnitPrice,
    discountLabel: best.discount.label,
    percentOff: percentOff(product.price, best.finalUnitPrice),
  };
}

// ---------------------------------------------------------------------------
// Bundles
// ---------------------------------------------------------------------------

/** Active flag and [startsAt, endsAt) window. */
export function isBundleActive(bundle: Bundle, now: Date): boolean {
  return bundle.active && isWithinWindow(now, bundle.startsAt, bundle.endsAt);
}

/**
 * Structural validity: positive integer price, 2+ items with distinct
 * products and positive integer quantities. Invalid bundles are ignored by
 * pricing (they are admin data errors, prevented by the admin form schema).
 */
export function isValidBundle(bundle: Bundle): boolean {
  if (!Number.isSafeInteger(bundle.price) || bundle.price < 1) return false;
  if (bundle.items.length < 2) return false;
  const products = new Set(bundle.items.map((item) => item.productId));
  if (products.size !== bundle.items.length) return false;
  return bundle.items.every((item) => Number.isSafeInteger(item.quantity) && item.quantity >= 1);
}

/** Working state for one cart line. */
interface LineState {
  index: number;
  line: CartLine;
  best: BestDiscount | null;
  /** Unit price with the best individual discount. */
  individualPrice: number;
  /** Units not yet consumed by a bundle. */
  remaining: number;
}

/** One unit consumed by a bundle set, with its individual price. */
interface ConsumedUnit {
  state: LineState;
  individualPrice: number;
}

/**
 * Picks the units one set of `bundle` would consume: for each bundle item, the
 * remaining units of that product with the HIGHEST individual price first
 * (maximises the customer's saving; ties by cart order). Null if not formable.
 */
function pickSetUnits(bundle: Bundle, states: readonly LineState[]): ConsumedUnit[] | null {
  const units: ConsumedUnit[] = [];
  for (const item of bundle.items) {
    const candidates = states
      .filter((s) => s.line.productId === item.productId && s.remaining > 0)
      .sort((a, b) => b.individualPrice - a.individualPrice || a.index - b.index);
    let needed = item.quantity;
    for (const state of candidates) {
      const take = Math.min(needed, state.remaining);
      for (let i = 0; i < take; i++) units.push({ state, individualPrice: state.individualPrice });
      needed -= take;
      if (needed === 0) break;
    }
    if (needed > 0) return null;
  }
  return units;
}

/**
 * Splits `bundlePrice` over the consumed units proportionally to their
 * individual prices. Saving per unit = floor(saving × price / total); the
 * integer remainder goes to the last unit after sorting by individual price
 * ascending (i.e. the most expensive unit), so the sum is exact and no unit
 * goes below 0.
 */
export function allocateBundlePrice(
  individualPrices: readonly number[],
  bundlePrice: number,
): number[] {
  const total = individualPrices.reduce((sum, p) => sum + p, 0);
  if (individualPrices.length === 0 || bundlePrice > total || bundlePrice < 0) {
    throw new DomainError("INVALID_BUNDLE_ALLOCATION", "bundle price must be within 0..total");
  }
  const saving = total - bundlePrice;
  const order = individualPrices
    .map((price, i) => ({ price, i }))
    .sort((a, b) => a.price - b.price || a.i - b.i);
  const result = new Array<number>(individualPrices.length);
  let distributed = 0;
  order.forEach(({ price, i }, position) => {
    const unitSaving =
      position === order.length - 1
        ? saving - distributed
        : total === 0
          ? 0
          : Math.floor((saving * price) / total);
    distributed += unitSaving;
    result[i] = price - unitSaving;
  });
  if (result.some((p) => p < 0)) {
    throw new DomainError("INVALID_BUNDLE_ALLOCATION", "allocation produced a negative price");
  }
  return result;
}

interface BundleAssignment {
  state: LineState;
  bundleId: string;
  price: number;
}

/**
 * Prices a cart: per line the single best discount, then bundles where they
 * are cheaper for the customer. Overlapping bundles are resolved greedily,
 * one set at a time: among all bundles that can still form a set from unused
 * units, the set with the highest saving (individual prices − bundle price)
 * is taken (ties: lower bundle id). Sets with no positive saving are never
 * taken. This is deterministic but not guaranteed globally optimal.
 */
export function priceCart({ cart, discounts, bundles, now }: PricingInput): PricedCart {
  const states: LineState[] = cart.map((line, index) => {
    assertAmount(line.unitPrice, "unitPrice");
    assertQuantity(line.quantity);
    const best = bestDiscountFor(line, discounts, now);
    return {
      index,
      line,
      best,
      individualPrice: best ? best.finalUnitPrice : line.unitPrice,
      remaining: line.quantity,
    };
  });

  const candidates = bundles
    .filter((b) => isBundleActive(b, now) && isValidBundle(b))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const assignments: BundleAssignment[] = [];
  for (;;) {
    let chosen: { bundle: Bundle; units: ConsumedUnit[]; saving: number } | null = null;
    for (const bundle of candidates) {
      const units = pickSetUnits(bundle, states);
      if (units === null) continue;
      const saving = units.reduce((sum, u) => sum + u.individualPrice, 0) - bundle.price;
      if (saving > 0 && (chosen === null || saving > chosen.saving)) {
        chosen = { bundle, units, saving };
      }
    }
    if (chosen === null) break;
    const prices = allocateBundlePrice(
      chosen.units.map((u) => u.individualPrice),
      chosen.bundle.price,
    );
    chosen.units.forEach((unit, i) => {
      unit.state.remaining -= 1;
      assignments.push({ state: unit.state, bundleId: chosen.bundle.id, price: prices[i] });
    });
  }

  const lines: PricedLine[] = [];
  for (const state of states) {
    const { line } = state;
    // Bundle portions of this cart line, grouped by (bundleId, price).
    const groups = new Map<string, { bundleId: string; price: number; quantity: number }>();
    for (const a of assignments) {
      if (a.state !== state) continue;
      const key = `${a.bundleId}\u0000${a.price}`;
      const group = groups.get(key);
      if (group) group.quantity += 1;
      else groups.set(key, { bundleId: a.bundleId, price: a.price, quantity: 1 });
    }
    const sortedGroups = [...groups.values()].sort((a, b) =>
      a.bundleId === b.bundleId ? a.price - b.price : a.bundleId < b.bundleId ? -1 : 1,
    );
    for (const group of sortedGroups) {
      lines.push({
        variantId: line.variantId,
        productId: line.productId,
        quantity: group.quantity,
        unitPrice: line.unitPrice,
        finalUnitPrice: group.price,
        appliedDiscount: null,
        bundleId: group.bundleId,
        lineTotal: group.price * group.quantity,
      });
    }
    if (state.remaining > 0) {
      lines.push({
        variantId: line.variantId,
        productId: line.productId,
        quantity: state.remaining,
        unitPrice: line.unitPrice,
        finalUnitPrice: state.individualPrice,
        appliedDiscount: state.best
          ? { id: state.best.discount.id, label: state.best.discount.label }
          : null,
        bundleId: null,
        lineTotal: state.individualPrice * state.remaining,
      });
    }
  }

  let subtotal = 0;
  let discountTotal = 0;
  let itemsTotal = 0;
  for (const l of lines) {
    subtotal += l.unitPrice * l.quantity;
    discountTotal += (l.unitPrice - l.finalUnitPrice) * l.quantity;
    itemsTotal += l.lineTotal;
  }
  return { lines, subtotal, discountTotal, itemsTotal };
}
