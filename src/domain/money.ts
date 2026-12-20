/**
 * Money arithmetic. Every amount is an INTEGER number of feninga
 * (1 KM = 100 feninga); floats are never used for money.
 */
import { DomainError } from "./errors";

/** Smallest price step after a percentage discount: 10 feninga (0,10 KM). */
export const PRICE_ROUNDING_STEP = 10;
export const MIN_PERCENT = 1;
export const MAX_PERCENT = 90;

/** Throws `INVALID_AMOUNT` unless `value` is a non-negative safe integer. */
export function assertAmount(value: number, name = "amount"): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new DomainError("INVALID_AMOUNT", `${name} must be a non-negative integer, got ${value}`);
  }
}

/** Throws `INVALID_QUANTITY` unless `value` is a positive safe integer. */
export function assertQuantity(value: number, name = "quantity"): void {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new DomainError("INVALID_QUANTITY", `${name} must be a positive integer, got ${value}`);
  }
}

/**
 * Price after a percentage discount, rounded HALF-UP to the nearest 10 feninga.
 * Integer-only arithmetic, so no floating-point drift.
 *
 * @example applyPercent(3990, 30) // 39,90 −30% = 27,93 → 2790 (27,90 KM)
 * @example applyPercent(3990, 50) // 19,95 → 2000 (half rounds up)
 */
export function applyPercent(price: number, percent: number): number {
  assertAmount(price, "price");
  if (!Number.isInteger(percent) || percent < MIN_PERCENT || percent > MAX_PERCENT) {
    throw new DomainError(
      "INVALID_PERCENT",
      `percent must be an integer ${MIN_PERCENT}–${MAX_PERCENT}, got ${percent}`,
    );
  }
  // price * (100 - percent) / 100, rounded half-up to a multiple of 10:
  // divide by 100 * 10 = 1000 with +500 for half-up.
  const scaled = price * (100 - percent);
  return Math.floor((scaled + 500) / 1000) * PRICE_ROUNDING_STEP;
}

/**
 * Price after subtracting a fixed amount, clamped at 0. A result of 0 means the
 * discount is not meaningful; pricing ignores such discounts.
 */
export function applyFixed(price: number, amount: number): number {
  assertAmount(price, "price");
  if (!Number.isSafeInteger(amount) || amount < 1) {
    throw new DomainError(
      "INVALID_AMOUNT",
      `fixed discount must be a positive integer, got ${amount}`,
    );
  }
  return Math.max(0, price - amount);
}

/** Sum of integer amounts. */
export function sumAmounts(values: readonly number[]): number {
  let total = 0;
  for (const value of values) {
    assertAmount(value);
    total += value;
  }
  return total;
}

/** unitPrice × quantity (quantity may be 0). */
export function lineAmount(unitPrice: number, quantity: number): number {
  assertAmount(unitPrice, "unitPrice");
  assertAmount(quantity, "quantity");
  return unitPrice * quantity;
}

/** Rounded percentage saved, for "−30%" badges. 0 when nothing is saved. */
export function percentOff(price: number, finalPrice: number): number {
  assertAmount(price, "price");
  assertAmount(finalPrice, "finalPrice");
  if (price === 0 || finalPrice >= price) return 0;
  return Math.round(((price - finalPrice) * 100) / price);
}
