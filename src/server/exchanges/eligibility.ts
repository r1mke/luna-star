import "server-only";

import type { EligibilityItem } from "@/domain";
import { coveredQuantity } from "@/domain/exchange-request";
import type { Prisma } from "@/generated/prisma/client";

/** What the eligibility rules need from an order line (portal reads and the service). */
export const eligibilityItemSelect = {
  id: true,
  productId: true,
  variantId: true,
  quantity: true,
  returnedQuantity: true,
  product: { select: { category: { select: { exchangeable: true } } } },
  exchangeItems: {
    select: { quantity: true, request: { select: { type: true, status: true } } },
  },
} satisfies Prisma.OrderItemSelect;

type EligibilityRow = Prisma.OrderItemGetPayload<{ select: typeof eligibilityItemSelect }>;

export function toEligibilityItem(row: EligibilityRow): EligibilityItem {
  return {
    orderItemId: row.id,
    quantity: row.quantity,
    alreadyRequestedQuantity: coveredQuantity(
      row.exchangeItems.map((e) => ({ ...e.request, quantity: e.quantity })),
      row.returnedQuantity,
    ),
    categoryExchangeable: row.product.category.exchangeable,
  };
}
