import "server-only";

import {
  discountPhase,
  discountPreview,
  type DiscountPhase,
  type DiscountPreviewRow,
} from "@/domain/discount-admin";
import { db } from "@/server/db";
import { getPricingContext } from "@/server/pricing/context";
import { toDomainDiscount } from "@/server/pricing/map";
import type { DiscountFormData } from "@/shared/schemas/discount-admin";

import { CatalogError } from "./catalog-action";

export const DISCOUNT_MESSAGES = {
  missing: "Sniženje više ne postoji.",
  onHomepage:
    "Sniženje je povezano s banerom na početnoj stranici. Prvo uklonite vezu ili obrišite baner.",
} as const;

const DISCOUNT_SELECT = {
  id: true,
  label: true,
  kind: true,
  valueType: true,
  value: true,
  scope: true,
  startsAt: true,
  endsAt: true,
  weekdays: true,
  active: true,
  categories: { select: { categoryId: true } },
  products: { select: { productId: true } },
} as const;

function toRow(data: DiscountFormData) {
  const { categoryIds, productIds, ...row } = data;
  return {
    row,
    categories: categoryIds.map((categoryId) => ({ categoryId })),
    products: productIds.map((productId) => ({ productId })),
  };
}

export async function createDiscount(data: DiscountFormData): Promise<{ id: string }> {
  const { row, categories, products } = toRow(data);
  return db.discount.create({
    data: { ...row, categories: { create: categories }, products: { create: products } },
    select: { id: true },
  });
}

export async function updateDiscount(id: string, data: DiscountFormData): Promise<void> {
  const { row, categories, products } = toRow(data);
  await db.discount.update({
    where: { id },
    data: {
      ...row,
      categories: { deleteMany: {}, create: categories },
      products: { deleteMany: {}, create: products },
    },
    select: { id: true },
  });
}

export async function setDiscountActive(id: string, active: boolean): Promise<void> {
  await db.discount.update({ where: { id }, data: { active }, select: { id: true } });
}

/** Orders keep their own copy of the label and price, so history is not affected. */
export async function deleteDiscount(id: string): Promise<void> {
  await db.$transaction(async (tx) => {
    // Without its discount a banner would be shown permanently.
    if ((await tx.homepageSection.count({ where: { discountId: id } })) > 0) {
      throw new CatalogError(DISCOUNT_MESSAGES.onHomepage);
    }
    await tx.discount.delete({ where: { id }, select: { id: true } });
  });
}

export async function listAdminDiscounts(now: Date) {
  const rows = await db.discount.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: {
      ...DISCOUNT_SELECT,
      categories: { select: { categoryId: true, category: { select: { name: true } } } },
      products: { select: { productId: true, product: { select: { name: true } } } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    label: row.label,
    kind: row.kind,
    valueType: row.valueType,
    value: row.value,
    scope: row.scope,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    weekdays: row.weekdays,
    active: row.active,
    phase: discountPhase(toDomainDiscount(row), now) satisfies DiscountPhase,
    targets: [
      ...row.categories.map((c) => c.category.name),
      ...row.products.map((p) => p.product.name),
    ],
  }));
}
export type AdminDiscount = Awaited<ReturnType<typeof listAdminDiscounts>>[number];

export async function getAdminDiscount(id: string) {
  return db.discount.findUnique({ where: { id }, select: DISCOUNT_SELECT });
}

/** Options for linking a homepage banner. */
export async function listDiscountOptions() {
  return db.discount.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, label: true },
  });
}

const PREVIEW_LIMIT = 50;

export type DiscountPreview = {
  total: number;
  rows: DiscountPreviewRow[];
};

/** Prices of the affected products while the (unsaved) discount applies. */
export async function previewDiscount(
  id: string | null,
  data: DiscountFormData,
  now: Date,
): Promise<DiscountPreview> {
  const [products, ctx] = await Promise.all([
    db.product.findMany({
      where: { status: { not: "ARCHIVED" } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, basePrice: true, categoryId: true },
    }),
    getPricingContext(),
  ]);
  const rows = discountPreview(
    { ...data, id: id ?? "novo" },
    products.map((p) => ({
      productId: p.id,
      name: p.name,
      price: p.basePrice,
      categoryIds: ctx.ancestors[p.categoryId] ?? [p.categoryId],
    })),
    ctx.discounts,
    now,
  );
  return { total: rows.length, rows: rows.slice(0, PREVIEW_LIMIT) };
}
