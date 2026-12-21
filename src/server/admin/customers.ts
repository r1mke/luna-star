import "server-only";

import { phoneSearchDigits } from "@/domain/admin-search";
import { customerStats, type CustomerStats } from "@/domain/customers";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import type { CustomerListQuery } from "@/shared/schemas/admin-customers";

import { loadPage, nameSearch, type AdminPage } from "./orders";

/** Admin reads for customers. Callers must have called requireAdmin(). */

function customerWhere({ filter, q }: CustomerListQuery): Prisma.UserWhereInput {
  const phone = q ? phoneSearchDigits(q) : null;
  return {
    role: filter === "osoblje" ? { in: ["STAFF", "OWNER"] } : "CUSTOMER",
    ...(filter === "oznaceni" && { isFlagged: true }),
    // Blocked staff are listed too: their accounts need to be found to unblock them.
    ...(filter === "blokirani" && { isBlocked: true, role: undefined }),
    ...(q && {
      OR: [
        { email: { contains: q, mode: "insensitive" as const } },
        { AND: nameSearch(q).map(({ OR }) => ({ OR: OR.map((v) => ({ name: v.contains })) })) },
        ...(phone ? [{ phone: { contains: phone } }] : []),
      ],
    }),
  };
}

const customerRowSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  isFlagged: true,
  isBlocked: true,
  createdAt: true,
  _count: { select: { orders: true } },
} satisfies Prisma.UserSelect;

export type CustomerRow = Prisma.UserGetPayload<{ select: typeof customerRowSelect }>;

export function listCustomers(query: CustomerListQuery): Promise<AdminPage<CustomerRow>> {
  const where = customerWhere(query);
  return loadPage(
    query.page,
    () => db.user.count({ where }),
    (range) =>
      db.user.findMany({
        where,
        select: customerRowSelect,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...range,
      }),
  );
}

export type CustomerHistory = {
  stats: CustomerStats;
  exchangeCount: number;
  returnCount: number;
  orders: {
    id: string;
    number: string;
    status: Prisma.OrderGetPayload<object>["status"];
    total: number;
    createdAt: Date;
  }[];
};

const HISTORY_ROWS = 10;

/**
 * Orders and statistics of one person: the account's orders plus orders with
 * the same e-mail (guests, or placed before registering).
 */
export async function getCustomerHistory({
  userId,
  email,
}: {
  userId: string | null;
  email: string;
}): Promise<CustomerHistory> {
  const orders = await db.order.findMany({
    where: { OR: [{ email }, ...(userId ? [{ userId }] : [])] },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      number: true,
      status: true,
      total: true,
      createdAt: true,
      exchangeRequests: { select: { type: true, refundAmount: true } },
    },
  });
  const requests = orders.flatMap((o) => o.exchangeRequests);
  return {
    stats: customerStats(
      orders.map((o) => ({
        status: o.status,
        total: o.total,
        refunded: o.exchangeRequests.reduce((sum, r) => sum + (r.refundAmount ?? 0), 0),
      })),
    ),
    exchangeCount: requests.filter((r) => r.type === "EXCHANGE").length,
    returnCount: requests.filter((r) => r.type === "RETURN").length,
    orders: orders.slice(0, HISTORY_ROWS).map(({ id, number, status, total, createdAt }) => ({
      id,
      number,
      status,
      total,
      createdAt,
    })),
  };
}

export async function getCustomerDetail(userId: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      emailVerified: true,
      isFlagged: true,
      flaggedReason: true,
      isBlocked: true,
      createdAt: true,
      addresses: {
        orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
        select: {
          id: true,
          fullName: true,
          phone: true,
          street: true,
          city: { select: { name: true, postalCode: true } },
        },
      },
    },
  });
  if (!user) return null;
  const [history, requests] = await Promise.all([
    getCustomerHistory({ userId: user.id, email: user.email }),
    db.exchangeRequest.findMany({
      where: { OR: [{ userId: user.id }, { order: { email: user.email } }] },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        type: true,
        status: true,
        reason: true,
        createdAt: true,
        order: { select: { number: true } },
      },
    }),
  ]);
  return { user, history, requests };
}
