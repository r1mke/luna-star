import "server-only";

import type { ExchangeReason, ExchangeStatus, ExchangeType } from "@/domain";
import { reservationDeadline } from "@/domain/exchange";
import { requestAvailability, type RequestAvailability } from "@/domain/exchange-request";
import { paginate, type Page } from "@/domain/listing-filters";
import type { RefundMethod } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { getShopSettings } from "@/server/settings";
import { accountIdSchema, orderNumberSchema } from "@/shared/schemas/account";
import { trackingLink } from "@/shared/tracking";

import { eligibilityItemSelect, toEligibilityItem } from "./eligibility";

/**
 * Customer reads of exchange/return requests. Every query filters by the
 * signed-in user's id. `internalNote`, event notes and staff ids are never
 * selected, so they cannot leak into a page.
 */

export const REQUESTS_PAGE_SIZE = 10;

export type ReplacementOption = {
  id: string;
  colorName: string;
  sizeLabel: string;
  stock: number;
};

export type RequestFormItem = {
  id: string;
  productName: string;
  colorName: string;
  sizeLabel: string | null;
  finalUnitPrice: number;
  /** Units that can still be requested; 0 = already covered by requests/returns. */
  remaining: number;
  /** false = hygiene category: only damaged or wrongly sent items (`isReasonAllowed`). */
  exchangeable: boolean;
  /** Other variants of the same product that are in stock. */
  options: ReplacementOption[];
};

export type RequestForm = {
  orderNumber: string;
  availability: RequestAvailability;
  items: RequestFormItem[];
};

/** Everything the request form needs, or null when the order is not the user's. */
export async function getRequestForm(
  userId: string,
  orderNumber: string,
  now: Date,
): Promise<RequestForm | null> {
  if (!orderNumberSchema.safeParse(orderNumber).success) return null;
  const [order, settings] = await Promise.all([
    db.order.findFirst({
      where: { number: orderNumber, userId },
      select: {
        number: true,
        status: true,
        deliveredAt: true,
        items: {
          orderBy: { id: "asc" },
          select: {
            ...eligibilityItemSelect,
            productName: true,
            colorName: true,
            sizeLabel: true,
            finalUnitPrice: true,
            product: {
              select: {
                category: { select: { exchangeable: true } },
                variants: {
                  where: { stock: { gt: 0 } },
                  orderBy: [{ color: { position: "asc" } }, { size: { position: "asc" } }],
                  select: {
                    id: true,
                    stock: true,
                    color: { select: { name: true } },
                    size: { select: { label: true } },
                  },
                },
              },
            },
          },
        },
      },
    }),
    getShopSettings(),
  ]);
  if (!order) return null;

  const eligibility = order.items.map(toEligibilityItem);
  return {
    orderNumber: order.number,
    availability: requestAvailability({
      orderStatus: order.status,
      deliveredAt: order.deliveredAt,
      now,
      windowDays: settings.exchangeWindowDays,
      items: eligibility,
    }),
    items: order.items.map((item, i) => ({
      id: item.id,
      productName: item.productName,
      colorName: item.colorName,
      sizeLabel: item.sizeLabel,
      finalUnitPrice: item.finalUnitPrice,
      remaining: Math.max(0, item.quantity - eligibility[i]!.alreadyRequestedQuantity),
      exchangeable: eligibility[i]!.categoryExchangeable,
      options: item.product.variants
        .filter((v) => v.id !== item.variantId)
        .map((v) => ({
          id: v.id,
          colorName: v.color.name,
          sizeLabel: v.size.label,
          stock: v.stock,
        })),
    })),
  };
}

export type RequestSummary = {
  id: string;
  type: ExchangeType;
  status: ExchangeStatus;
  createdAt: Date;
  orderNumber: string;
  items: { id: string; productName: string; quantity: number }[];
};

export async function listRequests(userId: string, page: number): Promise<Page<RequestSummary>> {
  const total = await db.exchangeRequest.count({ where: { userId } });
  const { page: current, pageCount } = paginate(
    Array.from({ length: total }),
    page,
    REQUESTS_PAGE_SIZE,
  );
  const rows = await db.exchangeRequest.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (current - 1) * REQUESTS_PAGE_SIZE,
    take: REQUESTS_PAGE_SIZE,
    select: {
      id: true,
      type: true,
      status: true,
      createdAt: true,
      order: { select: { number: true } },
      items: {
        orderBy: { id: "asc" },
        select: { id: true, quantity: true, orderItem: { select: { productName: true } } },
      },
    },
  });
  return {
    page: current,
    pageCount,
    total,
    pageSize: REQUESTS_PAGE_SIZE,
    items: rows.map(({ order, items, ...r }) => ({
      ...r,
      orderNumber: order.number,
      items: items.map((i) => ({
        id: i.id,
        productName: i.orderItem.productName,
        quantity: i.quantity,
      })),
    })),
  };
}

export type RequestDetail = {
  id: string;
  type: ExchangeType;
  status: ExchangeStatus;
  reason: ExchangeReason;
  customerNote: string | null;
  decisionMessage: string | null;
  refund: { amount: number; method: RefundMethod | null; paidAt: Date | null } | null;
  tracking: { courierName: string; number: string; url: string | null } | null;
  /** Approved exchange: the item must arrive by then or the replacement is released. */
  reservedUntil: Date | null;
  createdAt: Date;
  orderNumber: string;
  items: {
    id: string;
    productName: string;
    quantity: number;
    colorName: string;
    sizeLabel: string | null;
    replacement: { colorName: string; sizeLabel: string } | null;
  }[];
  events: { id: string; status: ExchangeStatus; at: Date }[];
};

export async function getRequest(userId: string, id: string): Promise<RequestDetail | null> {
  if (!accountIdSchema.safeParse(id).success) return null;
  const [row, settings] = await Promise.all([
    db.exchangeRequest.findFirst({
      where: { id, userId },
      select: {
        id: true,
        type: true,
        status: true,
        reason: true,
        customerNote: true,
        decisionMessage: true,
        refundAmount: true,
        refundMethod: true,
        refundedAt: true,
        decidedAt: true,
        newTrackingNumber: true,
        createdAt: true,
        order: { select: { number: true } },
        items: {
          orderBy: { id: "asc" },
          select: {
            id: true,
            quantity: true,
            orderItem: { select: { productName: true, colorName: true, sizeLabel: true } },
            newVariant: {
              select: { color: { select: { name: true } }, size: { select: { label: true } } },
            },
          },
        },
        events: {
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: { id: true, toStatus: true, createdAt: true },
        },
      },
    }),
    getShopSettings(),
  ]);
  if (!row) return null;
  return {
    id: row.id,
    type: row.type,
    status: row.status,
    reason: row.reason,
    customerNote: row.customerNote,
    decisionMessage: row.decisionMessage,
    refund:
      row.refundAmount === null
        ? null
        : { amount: row.refundAmount, method: row.refundMethod, paidAt: row.refundedAt },
    tracking: row.newTrackingNumber
      ? {
          courierName: settings.shipping.courierName,
          number: row.newTrackingNumber,
          url: trackingLink(settings.shipping.trackingUrl, row.newTrackingNumber),
        }
      : null,
    reservedUntil:
      row.type === "EXCHANGE" && row.status === "APPROVED" && row.decidedAt
        ? reservationDeadline(row.decidedAt)
        : null,
    createdAt: row.createdAt,
    orderNumber: row.order.number,
    items: row.items.map((i) => ({
      id: i.id,
      quantity: i.quantity,
      ...i.orderItem,
      replacement: i.newVariant && {
        colorName: i.newVariant.color.name,
        sizeLabel: i.newVariant.size.label,
      },
    })),
    events: row.events.map((e) => ({ id: e.id, status: e.toStatus, at: e.createdAt })),
  };
}
