import "server-only";

import type { OrderStatus } from "@/domain";
import { VOID_EXCHANGE_STATUSES } from "@/domain/exchange";
import { requestAvailability, type RequestAvailability } from "@/domain/exchange-request";
import { paginate, type Page } from "@/domain/listing-filters";
import { db } from "@/server/db";
import { eligibilityItemSelect, toEligibilityItem } from "@/server/exchanges/eligibility";
import { getShopSettings } from "@/server/settings";
import { orderNumberSchema } from "@/shared/schemas/account";
import { trackingLink } from "@/shared/tracking";

/**
 * The customer's own orders, always filtered by the signed-in user's id.
 * `internalNote`, status-event notes and staff ids are never selected.
 */

export const ORDERS_PAGE_SIZE = 10;

export type OrderSummary = {
  number: string;
  status: OrderStatus;
  createdAt: Date;
  total: number;
  /** Total pieces. */
  pieces: number;
};

const summarySelect = {
  number: true,
  status: true,
  createdAt: true,
  total: true,
  items: { select: { quantity: true } },
} as const;

const toSummary = ({
  items,
  ...order
}: Omit<OrderSummary, "pieces"> & { items: { quantity: number }[] }): OrderSummary => ({
  ...order,
  pieces: items.reduce((sum, i) => sum + i.quantity, 0),
});

export async function listOrders(userId: string, page: number): Promise<Page<OrderSummary>> {
  const total = await db.order.count({ where: { userId } });
  const { page: current, pageCount } = paginate(
    Array.from({ length: total }),
    page,
    ORDERS_PAGE_SIZE,
  );
  const rows = await db.order.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (current - 1) * ORDERS_PAGE_SIZE,
    take: ORDERS_PAGE_SIZE,
    select: summarySelect,
  });
  return {
    items: rows.map(toSummary),
    page: current,
    pageCount,
    total,
    pageSize: ORDERS_PAGE_SIZE,
  };
}

export type AccountOverview = {
  recentOrders: OrderSummary[];
  counts: { orders: number; openRequests: number; addresses: number; wishlist: number };
};

export async function getOverview(userId: string): Promise<AccountOverview> {
  const [recent, orders, openRequests, addresses, wishlist] = await Promise.all([
    db.order.findMany({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 3,
      select: summarySelect,
    }),
    db.order.count({ where: { userId } }),
    db.exchangeRequest.count({
      where: { userId, status: { notIn: ["COMPLETED", ...VOID_EXCHANGE_STATUSES] } },
    }),
    db.address.count({ where: { userId } }),
    db.wishlistItem.count({ where: { userId, product: { status: "PUBLISHED" } } }),
  ]);
  return {
    recentOrders: recent.map(toSummary),
    counts: { orders, openRequests, addresses, wishlist },
  };
}

export type OrderDetail = {
  number: string;
  status: OrderStatus;
  createdAt: Date;
  fullName: string;
  email: string;
  phone: string;
  street: string;
  cityName: string;
  postalCode: string;
  customerNote: string | null;
  cancelledReason: string | null;
  subtotal: number;
  discountTotal: number;
  shippingFee: number;
  total: number;
  tracking: { courierName: string; number: string; url: string | null } | null;
  items: {
    id: string;
    productName: string;
    colorName: string;
    sizeLabel: string | null;
    quantity: number;
    returnedQuantity: number;
    unitPrice: number;
    finalUnitPrice: number;
    discountLabel: string | null;
    isBundle: boolean;
  }[];
  events: { id: string; status: OrderStatus; at: Date }[];
  requests: { id: string; createdAt: Date }[];
  availability: RequestAvailability;
};

/** One order with snapshots, or null when it does not exist or is not the user's. */
export async function getOrder(
  userId: string,
  number: string,
  now: Date,
): Promise<OrderDetail | null> {
  if (!orderNumberSchema.safeParse(number).success) return null;
  const [order, settings] = await Promise.all([
    db.order.findFirst({
      where: { number, userId },
      select: {
        number: true,
        status: true,
        createdAt: true,
        fullName: true,
        email: true,
        phone: true,
        street: true,
        cityName: true,
        postalCode: true,
        customerNote: true,
        cancelledReason: true,
        subtotal: true,
        discountTotal: true,
        shippingFee: true,
        total: true,
        courierName: true,
        trackingNumber: true,
        deliveredAt: true,
        items: {
          orderBy: { id: "asc" },
          select: {
            ...eligibilityItemSelect,
            productName: true,
            colorName: true,
            sizeLabel: true,
            unitPrice: true,
            finalUnitPrice: true,
            discountLabel: true,
            bundleId: true,
          },
        },
        events: {
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: { id: true, toStatus: true, createdAt: true },
        },
        exchangeRequests: {
          where: { userId },
          orderBy: { createdAt: "desc" },
          select: { id: true, createdAt: true },
        },
      },
    }),
    getShopSettings(),
  ]);
  if (!order) return null;

  const {
    items,
    events,
    exchangeRequests,
    courierName,
    trackingNumber,
    deliveredAt,
    cancelledReason,
    ...rest
  } = order;
  return {
    ...rest,
    // Entered for the customer (also e-mailed), but only for cancelled orders.
    cancelledReason: order.status === "CANCELLED" ? cancelledReason : null,
    tracking: trackingNumber
      ? {
          courierName: courierName ?? settings.shipping.courierName,
          number: trackingNumber,
          url: trackingLink(settings.shipping.trackingUrl, trackingNumber),
        }
      : null,
    items: items.map((i) => ({
      id: i.id,
      productName: i.productName,
      colorName: i.colorName,
      sizeLabel: i.sizeLabel,
      quantity: i.quantity,
      returnedQuantity: i.returnedQuantity,
      unitPrice: i.unitPrice,
      finalUnitPrice: i.finalUnitPrice,
      discountLabel: i.discountLabel,
      isBundle: i.bundleId !== null,
    })),
    events: events.map((e) => ({ id: e.id, status: e.toStatus, at: e.createdAt })),
    requests: exchangeRequests,
    availability: requestAvailability({
      orderStatus: order.status,
      deliveredAt,
      now,
      windowDays: settings.exchangeWindowDays,
      items: items.map(toEligibilityItem),
    }),
  };
}
