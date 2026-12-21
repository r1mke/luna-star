/** Staff decisions on exchange requests that go beyond the state machine in exchange.ts. */
import { DomainError } from "./errors";

export interface RequestedReplacement {
  itemId: string;
  productId: string;
  quantity: number;
  /** Variant the customer asked for. */
  newVariantId: string | null;
}

/**
 * Replacement variant for every item of an approved exchange. Staff may pick
 * another size or color when the requested one is gone, but only of the same
 * product. The variant's price may differ (see replacementPriceDifference).
 * DomainError codes: UNKNOWN_ITEM, REPLACEMENT_MISSING, WRONG_PRODUCT.
 */
export function resolveReplacements(
  items: readonly RequestedReplacement[],
  chosen: readonly { itemId: string; newVariantId: string }[],
  productByVariant: ReadonlyMap<string, string>,
): { itemId: string; variantId: string; quantity: number }[] {
  const choice = new Map(chosen.map((c) => [c.itemId, c.newVariantId]));
  for (const itemId of choice.keys()) {
    if (!items.some((item) => item.itemId === itemId)) {
      throw new DomainError("UNKNOWN_ITEM", "item is not in the request");
    }
  }
  return items.map((item) => {
    const variantId = choice.get(item.itemId) ?? item.newVariantId;
    if (!variantId) throw new DomainError("REPLACEMENT_MISSING", "no replacement variant chosen");
    if (variantId !== item.newVariantId && productByVariant.get(variantId) !== item.productId) {
      throw new DomainError("WRONG_PRODUCT", "replacement must be a variant of the same product");
    }
    return { itemId: item.itemId, variantId, quantity: item.quantity };
  });
}

/**
 * How much more (positive) or less (negative) the replacement costs than the
 * regular price the customer ordered at. Information for staff only: the
 * system neither charges nor refunds the difference.
 */
export function replacementPriceDifference(
  ordered: { unitPrice: number; quantity: number },
  replacementPrice: number,
): number {
  return (replacementPrice - ordered.unitPrice) * ordered.quantity;
}

/** A condition for every item, exactly once. DomainError `CONDITION_MISSING` / `UNKNOWN_ITEM`. */
export function resolveConditions<C>(
  itemIds: readonly string[],
  given: readonly { itemId: string; condition: C }[],
): Map<string, C> {
  const conditions = new Map(given.map((g) => [g.itemId, g.condition]));
  if (given.some((g) => !itemIds.includes(g.itemId))) {
    throw new DomainError("UNKNOWN_ITEM", "item is not in the request");
  }
  if (itemIds.some((id) => !conditions.has(id))) {
    throw new DomainError("CONDITION_MISSING", "every received item needs a condition");
  }
  return conditions;
}
