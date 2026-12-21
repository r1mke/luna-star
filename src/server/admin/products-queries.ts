import "server-only";

import { getProductPriceDisplay } from "@/domain";
import { subtreeIds } from "@/domain/category-rules";
import { slugify } from "@/domain/slug";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { getPricingContext } from "@/server/pricing/context";
import { getShopSettings } from "@/server/settings";
import { PRODUCT_LIST_PAGE_SIZE, type ProductListQuery } from "@/shared/schemas/product-admin";

/** Product reads for the admin: always fresh from the database, every status. */

/** Name, slug (so "dzemper" finds "Džemper") or SKU contains the text. */
function matchesText(q: string): Prisma.ProductWhereInput {
  if (q === "") return {};
  const slug = slugify(q);
  return {
    OR: [
      { name: { contains: q, mode: "insensitive" } },
      ...(slug ? [{ slug: { contains: slug } }] : []),
      { variants: { some: { sku: { contains: q, mode: "insensitive" } } } },
    ],
  };
}

const firstImage = {
  where: { isVideo: false },
  orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  take: 1,
  select: { url: true },
} satisfies Prisma.ProductImageFindManyArgs;

export async function listAdminProducts(query: ProductListQuery) {
  const { stockLowThreshold } = await getShopSettings();
  const categoryIds = query.categoryId
    ? subtreeIds(
        await db.category.findMany({ select: { id: true, parentId: true } }),
        query.categoryId,
      )
    : null;
  const where: Prisma.ProductWhereInput = {
    AND: [
      matchesText(query.q),
      query.status ? { status: query.status } : {},
      categoryIds ? { categoryId: { in: categoryIds } } : {},
      query.lowStock ? { variants: { some: { stock: { lte: stockLowThreshold } } } } : {},
    ],
  };
  const total = await db.product.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / PRODUCT_LIST_PAGE_SIZE));
  const page = Math.min(query.page, pageCount);
  const rows = await db.product.findMany({
    where,
    orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
    skip: (page - 1) * PRODUCT_LIST_PAGE_SIZE,
    take: PRODUCT_LIST_PAGE_SIZE,
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
      basePrice: true,
      isFeatured: true,
      isNew: true,
      category: { select: { name: true } },
      images: firstImage,
      variants: { select: { stock: true } },
    },
  });
  return {
    total,
    page,
    pageCount,
    stockLowThreshold,
    items: rows.map(({ images, variants, category, ...row }) => ({
      ...row,
      categoryName: category.name,
      imageUrl: images[0]?.url ?? null,
      stock: variants.reduce((sum, v) => sum + v.stock, 0),
      /** Sizes at or below the threshold (sold-out ones included). */
      lowVariants: variants.filter((v) => v.stock <= stockLowThreshold).length,
      variantCount: variants.length,
    })),
  };
}
export type AdminProductListItem = Awaited<ReturnType<typeof listAdminProducts>>["items"][number];

/** Options for the product form selects. */
export async function getProductFormOptions() {
  const [categories, sizeSystems] = await Promise.all([
    db.category.findMany({
      select: { id: true, parentId: true, name: true, position: true, sizeSystemId: true },
    }),
    db.sizeSystem.findMany({
      orderBy: [{ position: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
  ]);
  return { categories, sizeSystems };
}

export async function getAdminProduct(id: string) {
  const [product, colors] = await Promise.all([
    db.product.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        categoryId: true,
        sizeSystemId: true,
        basePrice: true,
        status: true,
        isFeatured: true,
        isNew: true,
        composition: true,
        careInstructions: true,
        seoTitle: true,
        seoDescription: true,
        sizeSystem: {
          select: { sizes: { orderBy: { position: "asc" }, select: { id: true, label: true } } },
        },
        colors: {
          orderBy: [{ position: "asc" }, { colorId: "asc" }],
          select: { color: { select: { id: true, name: true, hex: true } } },
        },
        images: {
          orderBy: [{ position: "asc" }, { createdAt: "asc" }],
          select: { id: true, colorId: true, url: true, alt: true, isVideo: true },
        },
        variants: {
          select: { id: true, colorId: true, sizeId: true, sku: true, stock: true },
        },
      },
    }),
    db.color.findMany({
      orderBy: [{ position: "asc" }, { name: "asc" }],
      select: { id: true, name: true, hex: true },
    }),
  ]);
  return product && { ...product, colors: product.colors.map((c) => c.color), allColors: colors };
}
export type AdminProduct = NonNullable<Awaited<ReturnType<typeof getAdminProduct>>>;

export type PickerProduct = {
  id: string;
  name: string;
  /** Regular price (feninga). */
  price: number;
  /** Price with the discounts active now. */
  finalPrice: number;
  imageUrl: string | null;
  published: boolean;
};

async function pickerProducts(
  where: Prisma.ProductWhereInput,
  take: number | undefined,
  now: Date,
): Promise<PickerProduct[]> {
  const [rows, ctx] = await Promise.all([
    db.product.findMany({
      where,
      orderBy: { name: "asc" },
      take,
      select: {
        id: true,
        name: true,
        basePrice: true,
        status: true,
        categoryId: true,
        images: firstImage,
      },
    }),
    getPricingContext(),
  ]);
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    price: row.basePrice,
    finalPrice: getProductPriceDisplay(
      {
        productId: row.id,
        categoryIds: ctx.ancestors[row.categoryId] ?? [row.categoryId],
        price: row.basePrice,
      },
      ctx.discounts,
      now,
    ).finalPrice,
    imageUrl: row.images[0]?.url ?? null,
    published: row.status === "PUBLISHED",
  }));
}

const PICKER_LIMIT = 10;

/** Search for the product picker (discounts, bundles, homepage); archived products are left out. */
export const searchPickerProducts = (q: string, now: Date) =>
  pickerProducts({ AND: [matchesText(q), { status: { not: "ARCHIVED" } }] }, PICKER_LIMIT, now);

/** Already selected products, in the given order. */
export async function getPickerProducts(
  ids: readonly string[],
  now: Date,
): Promise<PickerProduct[]> {
  if (ids.length === 0) return [];
  const rows = await pickerProducts({ id: { in: [...ids] } }, undefined, now);
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}
