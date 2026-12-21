import "server-only";

import { sarajevoDayRange } from "@/domain/day-range";
import { DELIVERED_STATUSES } from "@/domain/order-admin";
import { revenueReport, type RevenueReport } from "@/domain/reports";
import type { ExchangeReason, ExchangeType } from "@/domain/types";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import type { ReportQuery } from "@/shared/schemas/admin-reports";

/**
 * Admin reports. Callers must have called requireAdmin(). Periods are
 * calendar days in Europe/Sarajevo; sales count by delivery date, refunds by
 * the date the money was given back (domain/reports.ts). No personal data.
 */

type Period = Pick<ReportQuery, "from" | "to">;

const DELIVERED = Prisma.sql`ARRAY[${Prisma.join([...DELIVERED_STATUSES])}]::"OrderStatus"[]`;

/** SUM/COUNT come back as bigint; report values are far below 2^53. */
const num = (value: bigint | null) => Number(value ?? 0);

const localPeriod = (column: Prisma.Sql, group: ReportQuery["group"]) =>
  Prisma.sql`to_char(${column} AT TIME ZONE 'Europe/Sarajevo', ${Prisma.raw(
    group === "mjesec" ? "'YYYY-MM'" : "'YYYY-MM-DD'",
  )})`;

export async function getRevenueReport(query: ReportQuery): Promise<RevenueReport> {
  const { gte, lt } = sarajevoDayRange(query.from, query.to);
  const [delivered, refunds] = await Promise.all([
    db.$queryRaw<{ period: string; orders: bigint; goods: bigint; shipping: bigint }[]>`
      SELECT ${localPeriod(Prisma.sql`"deliveredAt"`, query.group)} AS period,
             COUNT(*) AS orders,
             SUM("subtotal" - "discountTotal") AS goods,
             SUM("shippingFee") AS shipping
      FROM "Order"
      WHERE "status" = ANY(${DELIVERED}) AND "deliveredAt" >= ${gte} AND "deliveredAt" < ${lt}
      GROUP BY 1`,
    db.$queryRaw<{ period: string; amount: bigint }[]>`
      SELECT ${localPeriod(Prisma.sql`"refundedAt"`, query.group)} AS period,
             SUM("refundAmount") AS amount
      FROM "ExchangeRequest"
      WHERE "refundAmount" IS NOT NULL AND "refundedAt" >= ${gte} AND "refundedAt" < ${lt}
      GROUP BY 1`,
  ]);
  return revenueReport(
    delivered.map((r) => ({
      period: r.period,
      orders: num(r.orders),
      goods: num(r.goods),
      shipping: num(r.shipping),
    })),
    refunds.map((r) => ({ period: r.period, amount: num(r.amount) })),
  );
}

export type SalesRow = {
  name: string;
  /** Units delivered. */
  sold: number;
  /** Of those, units that came back since. */
  returned: number;
  /** Value of the units the customers kept. */
  revenue: number;
};

type RawSales = { name: string; sold: bigint; returned: bigint; revenue: bigint };
const salesRow = (r: RawSales): SalesRow => ({
  name: r.name,
  sold: num(r.sold),
  returned: num(r.returned),
  revenue: num(r.revenue),
});

const SALES_COLUMNS = Prisma.sql`
  SUM(i."quantity") AS sold,
  SUM(i."returnedQuantity") AS returned,
  SUM(i."finalUnitPrice" * (i."quantity" - i."returnedQuantity")) AS revenue`;

const deliveredItems = ({ from, to }: Period) => {
  const { gte, lt } = sarajevoDayRange(from, to);
  return Prisma.sql`
    FROM "OrderItem" i
    JOIN "Order" o ON o."id" = i."orderId"
      AND o."status" = ANY(${DELIVERED}) AND o."deliveredAt" >= ${gte} AND o."deliveredAt" < ${lt}
    JOIN "Product" p ON p."id" = i."productId"
    JOIN "Category" c ON c."id" = p."categoryId"
    LEFT JOIN "Category" parent ON parent."id" = c."parentId"`;
};

/** Sales by the product's current category ("Žene – Haljine"). */
export async function getCategoryReport(period: Period): Promise<SalesRow[]> {
  const rows = await db.$queryRaw<RawSales[]>`
    SELECT CASE WHEN parent."id" IS NULL THEN c."name"
                ELSE parent."name" || ' – ' || c."name" END AS name,
           ${SALES_COLUMNS}
    ${deliveredItems(period)}
    GROUP BY c."id", c."name", parent."id", parent."name"
    ORDER BY revenue DESC, name`;
  return rows.map(salesRow);
}

/** Products by units kept by customers. */
export async function getBestSellers(period: Period, limit: number): Promise<SalesRow[]> {
  const rows = await db.$queryRaw<RawSales[]>`
    SELECT p."name" AS name, ${SALES_COLUMNS}
    ${deliveredItems(period)}
    GROUP BY p."id", p."name"
    ORDER BY SUM(i."quantity" - i."returnedQuantity") DESC, revenue DESC, name
    LIMIT ${limit}`;
  return rows.map(salesRow);
}

export type ReturnsReport = {
  /** Requests received in the period (rejected ones excluded). */
  requests: {
    type: ExchangeType;
    reason: ExchangeReason;
    count: number;
    units: number;
    refunded: number;
  }[];
  refused: { count: number; total: number };
  cancelled: { count: number; total: number };
};

export async function getReturnsReport(period: Period): Promise<ReturnsReport> {
  const { gte, lt } = sarajevoDayRange(period.from, period.to);
  const [requests, endings] = await Promise.all([
    db.$queryRaw<
      {
        type: ExchangeType;
        reason: ExchangeReason;
        count: bigint;
        units: bigint;
        refunded: bigint | null;
      }[]
    >`
      SELECT r."type"::text AS type, r."reason"::text AS reason, COUNT(*) AS count,
             SUM(u.units) AS units, SUM(r."refundAmount") AS refunded
      FROM "ExchangeRequest" r
      CROSS JOIN LATERAL (
        SELECT COALESCE(SUM("quantity"), 0) AS units
        FROM "ExchangeRequestItem" WHERE "requestId" = r."id"
      ) u
      WHERE r."status" <> 'REJECTED' AND r."createdAt" >= ${gte} AND r."createdAt" < ${lt}
      GROUP BY r."type", r."reason"
      ORDER BY r."type", count DESC, r."reason"`,
    // REFUSED and CANCELLED are final, so each order has at most one such event.
    db.$queryRaw<{ status: "REFUSED" | "CANCELLED"; count: bigint; total: bigint }[]>`
      SELECT e."toStatus"::text AS status, COUNT(*) AS count, SUM(o."total") AS total
      FROM "OrderStatusEvent" e JOIN "Order" o ON o."id" = e."orderId"
      WHERE e."toStatus" IN ('REFUSED', 'CANCELLED')
        AND e."createdAt" >= ${gte} AND e."createdAt" < ${lt}
      GROUP BY e."toStatus"`,
  ]);
  const ending = (status: "REFUSED" | "CANCELLED") => {
    const row = endings.find((e) => e.status === status);
    return { count: num(row?.count ?? null), total: num(row?.total ?? null) };
  };
  return {
    requests: requests.map((r) => ({
      type: r.type,
      reason: r.reason,
      count: num(r.count),
      units: num(r.units),
      refunded: num(r.refunded),
    })),
    refused: ending("REFUSED"),
    cancelled: ending("CANCELLED"),
  };
}
