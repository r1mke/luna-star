import "server-only";

import { after } from "next/server";

import { reservationDeadline } from "@/domain/exchange";
import type { ExchangeStatus, OrderStatus } from "@/domain/types";
import type { EmailVars } from "@/emails/render";
import type { EmailTemplateKey } from "@/emails/templates";
import type { Prisma } from "@/generated/prisma/client";
import { absoluteUrl } from "@/server/absolute-url";
import { db } from "@/server/db";
import { loadEmailSettings, sendTemplate } from "@/server/email/send-template";
import { formatKM } from "@/shared/format";
import { formatDate } from "@/shared/format-date";
import { REFUND_METHOD_LABELS } from "@/shared/schemas/admin-orders";
import { trackingLink } from "@/shared/tracking";

/**
 * Domain events → customer and staff e-mails (docs/01-analiza.md §11.5).
 *
 * Rules for callers:
 * - Call AFTER the database transaction has committed (never inside it), and
 *   only when this call won the guarded status change: that is what makes it
 *   one e-mail per change.
 * - Wrap in `notifySafely`, so a failure never undoes or fails the user's action.
 */

/** Statuses the customer hears about; the others (packed, refused, returns) are internal. */
const ORDER_EMAILS: Partial<Record<OrderStatus, EmailTemplateKey>> = {
  CONFIRMED: "order.confirmed",
  SHIPPED: "order.shipped",
  DELIVERED: "order.delivered",
  CANCELLED: "order.cancelled",
};
const EXCHANGE_EMAILS: Partial<Record<ExchangeStatus, EmailTemplateKey>> = {
  APPROVED: "exchange.approved",
  REJECTED: "exchange.rejected",
  EXPIRED: "exchange.expired",
  NEW_SHIPMENT_SENT: "exchange.shipped",
  REFUNDED: "exchange.refunded",
};

const orderSelect = {
  id: true,
  number: true,
  userId: true,
  fullName: true,
  email: true,
  phone: true,
  street: true,
  postalCode: true,
  cityName: true,
  shippingFee: true,
  total: true,
  courierName: true,
  trackingNumber: true,
  cancelledReason: true,
  items: {
    orderBy: { id: "asc" },
    select: {
      productName: true,
      colorName: true,
      sizeLabel: true,
      quantity: true,
      finalUnitPrice: true,
    },
  },
} satisfies Prisma.OrderSelect;
type OrderForEmail = Prisma.OrderGetPayload<{ select: typeof orderSelect }>;

function orderVars(order: OrderForEmail, trackingTemplate: string): EmailVars {
  return {
    customerName: order.fullName,
    orderNumber: order.number,
    orderItems: order.items.map((i) => [
      `${i.quantity} × ${i.productName} (${[i.colorName, i.sizeLabel].filter(Boolean).join(", ")})`,
      formatKM(i.quantity * i.finalUnitPrice),
    ]),
    shippingFee: order.shippingFee === 0 ? "besplatno" : formatKM(order.shippingFee),
    orderTotal: formatKM(order.total),
    shippingAddress: `${order.fullName}\n${order.street}\n${order.postalCode} ${order.cityName}\n${order.phone}`,
    courierName: order.courierName,
    trackingNumber: order.trackingNumber,
    trackingUrl: trackingLink(trackingTemplate, order.trackingNumber ?? ""),
    cancelReason: order.cancelledReason,
    // Guests have no portal; the info page explains how to ask for an exchange.
    actionUrl: absoluteUrl(
      order.userId ? `/moj-nalog/narudzbe/${order.number}` : "/zamjena-i-povrat",
    ),
    adminUrl: absoluteUrl(`/admin/narudzbe/${order.id}`),
  };
}

async function loadOrder(orderId: string) {
  const [order, settings] = await Promise.all([
    db.order.findUniqueOrThrow({ where: { id: orderId }, select: orderSelect }),
    loadEmailSettings(),
  ]);
  const vars = orderVars(order, settings.shipping.trackingUrl);
  return { vars, settings, to: order.email, orderId };
}

async function loadRequest(requestId: string) {
  const [request, settings] = await Promise.all([
    db.exchangeRequest.findUniqueOrThrow({
      where: { id: requestId },
      select: {
        type: true,
        decidedAt: true,
        decisionMessage: true,
        refundAmount: true,
        refundMethod: true,
        newTrackingNumber: true,
        order: { select: orderSelect },
      },
    }),
    loadEmailSettings(),
  ]);
  const { order, type, decidedAt, newTrackingNumber, refundMethod } = request;
  const trackingTemplate = settings.shipping.trackingUrl;
  const vars: EmailVars = {
    ...orderVars(order, trackingTemplate),
    requestType: type === "EXCHANGE" ? "zamjena" : "povrat",
    decisionMessage: request.decisionMessage,
    // Only an exchange holds a reserved piece.
    itemDeadline:
      type === "EXCHANGE" && decidedAt ? formatDate(reservationDeadline(decidedAt)) : null,
    refundAmount: request.refundAmount === null ? null : formatKM(request.refundAmount),
    refundMethod: refundMethod && REFUND_METHOD_LABELS[refundMethod].toLowerCase(),
    trackingNumber: newTrackingNumber,
    trackingUrl: trackingLink(trackingTemplate, newTrackingNumber ?? ""),
    actionUrl: absoluteUrl(`/moj-nalog/zahtjevi/${requestId}`),
    adminUrl: absoluteUrl(`/admin/zamjene/${requestId}`),
  };
  return { vars, settings, to: order.email, orderId: order.id, exchangeRequestId: requestId };
}

/** The customer's receipt and, when an address is set, the alert for the shop. */
async function sendWithStaffAlert(
  mail: Awaited<ReturnType<typeof loadOrder | typeof loadRequest>>,
  key: EmailTemplateKey,
  staffKey: EmailTemplateKey,
): Promise<void> {
  const staff = mail.settings.adminNotificationEmail;
  await Promise.all([
    sendTemplate({ ...mail, key }),
    staff ? sendTemplate({ ...mail, key: staffKey, to: staff }) : null,
  ]);
}

/** A new order was placed. */
export async function onOrderPlaced({ orderId }: { orderId: string }): Promise<void> {
  await sendWithStaffAlert(await loadOrder(orderId), "order.created", "order.created.admin");
}

/** Staff changed an order's status. */
export async function onOrderStatusChanged(event: {
  orderId: string;
  from: OrderStatus;
  to: OrderStatus;
}): Promise<void> {
  const key = ORDER_EMAILS[event.to];
  if (key) await sendTemplate({ ...(await loadOrder(event.orderId)), key });
}

/** Customer submitted an exchange/return request. */
export async function onExchangeRequested({ requestId }: { requestId: string }): Promise<void> {
  const mail = await loadRequest(requestId);
  await sendWithStaffAlert(mail, "exchange.received", "exchange.received.admin");
}

/** Staff (or the nightly expiry) moved an exchange/return request. */
export async function onExchangeStatusChanged(event: {
  requestId: string;
  from: ExchangeStatus;
  to: ExchangeStatus;
}): Promise<void> {
  const key = EXCHANGE_EMAILS[event.to];
  if (key) await sendTemplate({ ...(await loadRequest(event.requestId)), key });
}

/**
 * Runs a notification without ever failing the caller. Inside a request it
 * runs after the response, so sending never slows the user down; elsewhere
 * (scripts, tests) it is awaited.
 */
export async function notifySafely(run: () => Promise<void>): Promise<void> {
  const guarded = async () => {
    try {
      await run();
    } catch (error) {
      // Type only: messages may contain personal data.
      console.error("notification failed:", error instanceof Error ? error.name : typeof error);
    }
  };
  try {
    after(guarded);
  } catch {
    // `after` throws outside a request.
    await guarded();
  }
}
