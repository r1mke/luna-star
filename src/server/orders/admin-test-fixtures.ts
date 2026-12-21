/** Fixtures for the admin order/exchange integration tests. Never import from app code. */
import type { OrderStatus } from "@/domain/types";
import type { PrismaClient } from "@/generated/prisma/client";
import { createVariantFixture, orderData } from "@/server/testing/db-helpers";

let counter = 0;
const next = () => ++counter;

export async function createUser(
  db: PrismaClient,
  role: "CUSTOMER" | "STAFF" | "OWNER" = "CUSTOMER",
) {
  return db.user.create({
    data: { email: `u${next()}-${role.toLowerCase()}@example.com`, name: "Test", role },
  });
}

/** One product with sizes M and L (stock given for each). */
export async function createTwoSizes(db: PrismaClient, stockM: number, stockL: number) {
  const base = await createVariantFixture(db, { stock: stockM, basePrice: 3000 });
  const sizeL = await db.size.create({
    data: { systemId: base.system.id, label: "L", position: 1 },
  });
  const variantL = await db.variant.create({
    data: {
      productId: base.product.id,
      colorId: base.color.id,
      sizeId: sizeL.id,
      sku: `L-${base.variant.sku}`.slice(0, 40),
      stock: stockL,
    },
  });
  return { ...base, variantM: base.variant, variantL };
}

/** Order for BiH (10 KM shipping) with the given lines at 30 KM regular / `price` final. */
export async function createOrder(
  db: PrismaClient,
  {
    status = "NEW",
    lines,
    userId,
    price = 2500,
  }: {
    status?: OrderStatus;
    lines: { variantId: string; productId: string; quantity: number }[];
    userId?: string;
    price?: number;
  },
) {
  const units = lines.reduce((sum, l) => sum + l.quantity, 0);
  const subtotal = units * 3000;
  const discountTotal = units * (3000 - price);
  return db.order.create({
    data: {
      ...orderData(`MS-${String(next()).padStart(6, "0")}`),
      status,
      userId,
      zone: "BIH",
      subtotal,
      discountTotal,
      shippingFee: 1000,
      total: subtotal - discountTotal + 1000,
      deliveredAt: status === "DELIVERED" ? new Date() : null,
      items: {
        create: lines.map((l) => ({
          ...l,
          productName: "Test majica",
          colorName: "Crna",
          sizeLabel: "M",
          sku: "SKU",
          unitPrice: 3000,
          finalUnitPrice: price,
        })),
      },
    },
    include: { items: { orderBy: { id: "asc" } } },
  });
}

export const stockOf = async (db: PrismaClient, variantId: string) =>
  (await db.variant.findUniqueOrThrow({ where: { id: variantId } })).stock;
