import type { Bundle, Discount } from "@/domain";

/**
 * Pure mappers from database rows to the domain's pricing inputs.
 * Kept free of Prisma imports (structural types) so they are unit-testable.
 */

export type DiscountRow = {
  id: string;
  label: string;
  kind: Discount["kind"];
  valueType: Discount["valueType"];
  value: number;
  scope: Discount["scope"];
  startsAt: Date | null;
  endsAt: Date | null;
  weekdays: number[];
  active: boolean;
  categories: { categoryId: string }[];
  products: { productId: string }[];
};

export type BundleRow = {
  id: string;
  name: string;
  price: number;
  active: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  items: { productId: string; quantity: number }[];
};

export function toDomainDiscount(row: DiscountRow): Discount {
  return {
    id: row.id,
    label: row.label,
    kind: row.kind,
    valueType: row.valueType,
    value: row.value,
    scope: row.scope,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    weekdays: row.weekdays,
    active: row.active,
    categoryIds: row.categories.map((c) => c.categoryId),
    productIds: row.products.map((p) => p.productId),
  };
}

export function toDomainBundle(row: BundleRow): Bundle {
  return {
    id: row.id,
    name: row.name,
    price: row.price,
    active: row.active,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    items: row.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
  };
}

/**
 * categoryId → [categoryId, parentId, grandparentId, …]. Discounts scoped to a
 * parent category apply to products in its subcategories. Cycles (which the
 * admin must prevent) are cut instead of looping forever.
 */
export function buildAncestorMap(
  categories: readonly { id: string; parentId: string | null }[],
): Record<string, string[]> {
  const parentOf = new Map(categories.map((c) => [c.id, c.parentId]));
  const result: Record<string, string[]> = {};
  for (const { id } of categories) {
    const chain: string[] = [];
    let current: string | null | undefined = id;
    while (current && !chain.includes(current)) {
      chain.push(current);
      current = parentOf.get(current);
    }
    result[id] = chain;
  }
  return result;
}
