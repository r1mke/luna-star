import "server-only";

import { VOID_EXCHANGE_STATUSES } from "@/domain/exchange";
import type { Prisma } from "@/generated/prisma/client";
import { getCustomerHistory } from "@/server/admin/customers";
import { loadPage, orderSearchWhere, type AdminPage } from "@/server/admin/orders";
import { db } from "@/server/db";
import { wasShippingRefunded } from "@/server/orders/admin-returns";
import type { ExchangeListQuery } from "@/shared/schemas/admin-exchanges";

/** Admin reads for exchange/return requests. Callers must have called requireAdmin(). */

const requestRowSelect = {
  id: true,
  type: true,
  status: true,
  reason: true,
  createdAt: true,
  order: { select: { id: true, number: true, fullName: true, phone: true } },
  items: { select: { quantity: true, orderItem: { select: { productName: true } } } },
} satisfies Prisma.ExchangeRequestSelect;

export type ExchangeRow = Prisma.ExchangeRequestGetPayload<{ select: typeof requestRowSelect }>;

export function listExchangeRequests(query: ExchangeListQuery): Promise<AdminPage<ExchangeRow>> {
  const where: Prisma.ExchangeRequestWhereInput = {
    ...(query.status && { status: query.status }),
    ...(query.type && { type: query.type }),
    ...(query.q && { order: orderSearchWhere(query.q) }),
  };
  return loadPage(
    query.page,
    () => db.exchangeRequest.count({ where }),
    (range) =>
      db.exchangeRequest.findMany({
        where,
        select: requestRowSelect,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...range,
      }),
  );
}

const variantLabel = { color: { select: { name: true } }, size: { select: { label: true } } };

/** Request, customer history and stock of possible replacements (docs §11.4), or null. */
export async function getExchangeDetail(requestId: string) {
  const request = await db.exchangeRequest.findUnique({
    where: { id: requestId },
    include: {
      user: { select: { id: true, createdAt: true, isFlagged: true, flaggedReason: true } },
      decidedBy: { select: { name: true, email: true } },
      order: {
        select: {
          id: true,
          number: true,
          status: true,
          userId: true,
          fullName: true,
          email: true,
          phone: true,
          street: true,
          postalCode: true,
          cityName: true,
          shippingFee: true,
          deliveredAt: true,
          createdAt: true,
          exchangeRequests: {
            where: { status: { notIn: [...VOID_EXCHANGE_STATUSES] } },
            select: {
              refundAmount: true,
              items: {
                select: {
                  orderItemId: true,
                  quantity: true,
                  orderItem: { select: { finalUnitPrice: true } },
                },
              },
            },
          },
        },
      },
      items: {
        orderBy: { id: "asc" },
        include: {
          orderItem: true,
          newVariant: { select: { id: true, sku: true, stock: true, ...variantLabel } },
        },
      },
      events: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        include: { actor: { select: { name: true, email: true } } },
      },
    },
  });
  if (!request) return null;

  const [history, variants] = await Promise.all([
    getCustomerHistory({ userId: request.order.userId, email: request.order.email }),
    // Only an undecided exchange needs the choice of replacements.
    request.type === "EXCHANGE" && request.status === "PENDING"
      ? db.variant.findMany({
          where: { productId: { in: request.items.map((i) => i.orderItem.productId) } },
          orderBy: [{ color: { position: "asc" } }, { size: { position: "asc" } }],
          select: {
            id: true,
            productId: true,
            stock: true,
            priceOverride: true,
            product: { select: { basePrice: true } },
            ...variantLabel,
          },
        })
      : [],
  ]);
  return { request, history, variants, shippingRefunded: wasShippingRefunded(request.order) };
}

export type ExchangeDetail = NonNullable<Awaited<ReturnType<typeof getExchangeDetail>>>;
