import "server-only";

import { isVoidExchange } from "@/domain/exchange";
import { diacriticVariants, phoneSearchDigits } from "@/domain/admin-search";
import { sarajevoDayStart, addDays } from "@/domain/day-range";
import { returnableQuantity } from "@/domain/order-admin";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { itemCoverage, wasShippingRefunded } from "@/server/orders/admin-returns";
import { ADMIN_PAGE_SIZE } from "@/shared/schemas/admin-common";
import type { OrderListQuery } from "@/shared/schemas/admin-orders";

/** Admin reads for orders. Callers must have called requireAdmin(). */

export type AdminPage<T> = { items: T[]; total: number; page: number; pageCount: number };

/** Counts, clamps the page (a page past the end shows the last one) and loads it. */
export async function loadPage<T>(
  page: number,
  count: () => Promise<number>,
  load: (range: { skip: number; take: number }) => Promise<T[]>,
): Promise<AdminPage<T>> {
  const total = await count();
  const pageCount = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const skip = (current - 1) * ADMIN_PAGE_SIZE;
  const items = total === 0 ? [] : await load({ skip, take: ADMIN_PAGE_SIZE });
  return { items, total, page: current, pageCount };
}

type TextFilter = { contains: string; mode: "insensitive" };
const like = (text: string): TextFilter => ({ contains: text, mode: "insensitive" });

/** Every word must appear in the name, with or without Bosnian diacritics. */
export function nameSearch(q: string): { OR: { contains: TextFilter }[] }[] {
  return q
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 4)
    .map((word) => ({ OR: diacriticVariants(word).map((v) => ({ contains: like(v) })) }));
}

export function orderSearchWhere(q: string): Prisma.OrderWhereInput {
  const phone = phoneSearchDigits(q);
  return {
    OR: [
      { number: like(q) },
      { email: like(q) },
      {
        AND: nameSearch(q).map(({ OR }) => ({ OR: OR.map((v) => ({ fullName: v.contains })) })),
      },
      ...(phone ? [{ phone: { contains: phone } }] : []),
    ],
  };
}

function orderListWhere(query: OrderListQuery): Prisma.OrderWhereInput {
  const createdAt = {
    ...(query.from && { gte: sarajevoDayStart(query.from) }),
    ...(query.to && { lt: sarajevoDayStart(addDays(query.to, 1)) }),
  };
  return {
    ...(query.status && { status: query.status }),
    ...(query.zone && { zone: query.zone }),
    ...((query.from || query.to) && { createdAt }),
    ...(query.q && orderSearchWhere(query.q)),
  };
}

export const orderRowSelect = {
  id: true,
  number: true,
  status: true,
  fullName: true,
  phone: true,
  cityName: true,
  zone: true,
  total: true,
  createdAt: true,
  codCollectedAt: true,
  user: { select: { isFlagged: true } },
} satisfies Prisma.OrderSelect;

export type OrderRow = Prisma.OrderGetPayload<{ select: typeof orderRowSelect }>;

export function listOrders(query: OrderListQuery): Promise<AdminPage<OrderRow>> {
  const where = orderListWhere(query);
  return loadPage(
    query.page,
    () => db.order.count({ where }),
    (range) =>
      db.order.findMany({
        where,
        select: orderRowSelect,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...range,
      }),
  );
}

/** Everything the order page shows, or null. */
export async function getOrderDetail(orderId: string) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: {
      user: { select: { id: true, createdAt: true, isFlagged: true, flaggedReason: true } },
      items: {
        orderBy: { id: "asc" },
        include: { product: { select: { slug: true } } },
      },
      events: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        include: { actor: { select: { name: true, email: true } } },
      },
      emailLogs: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          to: true,
          subject: true,
          templateKey: true,
          status: true,
          createdAt: true,
        },
      },
      exchangeRequests: {
        orderBy: { createdAt: "desc" },
        include: {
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
  });
  if (!order) return null;

  const active = order.exchangeRequests.filter((r) => !isVoidExchange(r.status));
  return {
    ...order,
    items: order.items.map((item) => ({
      ...item,
      returnable: returnableQuantity({
        ...item,
        coveredQuantity: itemCoverage(item, active),
      }),
    })),
    shippingRefunded: wasShippingRefunded({ exchangeRequests: active }),
  };
}

export type OrderDetail = NonNullable<Awaited<ReturnType<typeof getOrderDetail>>>;

/** Only what is printed on the delivery note. */
export function getDeliveryNote(orderId: string) {
  return db.order.findUnique({
    where: { id: orderId },
    select: {
      number: true,
      fullName: true,
      phone: true,
      street: true,
      cityName: true,
      postalCode: true,
      customerNote: true,
      subtotal: true,
      discountTotal: true,
      shippingFee: true,
      total: true,
      courierName: true,
      trackingNumber: true,
      createdAt: true,
      items: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          productName: true,
          colorName: true,
          sizeLabel: true,
          sku: true,
          quantity: true,
          finalUnitPrice: true,
        },
      },
    },
  });
}
