import "server-only";

import { COD_DUE_STATUSES } from "@/domain/order-admin";
import { sarajevoDate } from "@/domain/time";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { getShopSettings } from "@/server/settings";

import { orderRowSelect } from "./orders";
import { getRevenueReport } from "./reports";

const ROWS = 8;

/** Data for the admin start page. Callers must have called requireAdmin(). */
export async function getDashboard(now: Date = new Date()) {
  const { stockLowThreshold } = await getShopSettings();
  const today = sarajevoDate(now);
  const lowStock: Prisma.VariantWhereInput = {
    stock: { lte: stockLowThreshold },
    product: { status: "PUBLISHED" },
  };
  const codDue: Prisma.OrderWhereInput = {
    status: { in: [...COD_DUE_STATUSES] },
    codCollectedAt: null,
  };

  const [
    newOrders,
    revenue,
    cod,
    lowStockCount,
    lowStockVariants,
    latestOrders,
    pendingCount,
    pendingRequests,
  ] = await Promise.all([
    db.order.count({ where: { status: "NEW" } }),
    getRevenueReport({ from: `${today.slice(0, 8)}01`, to: today, group: "mjesec" }),
    db.order.aggregate({ where: codDue, _sum: { total: true }, _count: true }),
    db.variant.count({ where: lowStock }),
    db.variant.findMany({
      where: lowStock,
      orderBy: [{ stock: "asc" }, { sku: "asc" }],
      take: ROWS,
      select: {
        id: true,
        sku: true,
        stock: true,
        color: { select: { name: true } },
        size: { select: { label: true } },
        product: { select: { name: true } },
      },
    }),
    db.order.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: ROWS,
      select: orderRowSelect,
    }),
    db.exchangeRequest.count({ where: { status: "PENDING" } }),
    db.exchangeRequest.findMany({
      where: { status: "PENDING" },
      // Oldest first: they have waited the longest.
      orderBy: { createdAt: "asc" },
      take: ROWS,
      select: {
        id: true,
        type: true,
        reason: true,
        createdAt: true,
        order: { select: { number: true, fullName: true } },
      },
    }),
  ]);

  return {
    newOrders,
    revenue: revenue.total,
    cod: { total: cod._sum.total ?? 0, count: cod._count },
    stockLowThreshold,
    lowStockCount,
    lowStockVariants,
    latestOrders,
    pendingCount,
    pendingRequests,
  };
}
