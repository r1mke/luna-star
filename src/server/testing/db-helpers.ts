/**
 * Helpers for integration tests (real PostgreSQL). Never import from app code.
 */
import type { PrismaClient } from "@/generated/prisma/client";

/**
 * Only a missing database may skip tests, and only locally. Broken
 * configuration (e.g. env validation) always fails, and so does CI.
 */
export async function isDatabaseReachable(): Promise<boolean> {
  const { DATABASE_URL, CI } = process.env;
  if (!DATABASE_URL) {
    if (CI) throw new Error("DATABASE_URL is not set in CI");
    return false;
  }
  const { db } = await import("@/server/db");
  try {
    await db.$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    if (CI) throw error;
    return false;
  }
}

/** Empties every application table (keeps the migration history). */
export async function truncateAll(db: PrismaClient): Promise<void> {
  const tables = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) return;
  const list = tables.map(({ tablename }) => `"public"."${tablename}"`).join(", ");
  await db.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

let counter = 0;
const unique = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`;

/** Minimal catalog row chain for one variant: size system → size, category, color, product, variant. */
export async function createVariantFixture(
  db: PrismaClient,
  { stock, basePrice = 2990 }: { stock: number; basePrice?: number },
) {
  const key = unique("t");
  const system = await db.sizeSystem.create({
    data: { name: `Sistem ${key}`, sizes: { create: [{ label: "M", position: 0 }] } },
    include: { sizes: true },
  });
  const category = await db.category.create({ data: { name: "Test", slug: `kat-${key}` } });
  const color = await db.color.create({ data: { name: `Boja ${key}`, hex: "#16213A" } });
  const product = await db.product.create({
    data: {
      name: "Test majica",
      slug: `majica-${key}`,
      categoryId: category.id,
      sizeSystemId: system.id,
      basePrice,
      status: "PUBLISHED",
    },
  });
  const variant = await db.variant.create({
    data: {
      productId: product.id,
      colorId: color.id,
      sizeId: system.sizes[0]!.id,
      sku: `SKU-${key}`.slice(0, 40),
      stock,
    },
  });
  return { system, size: system.sizes[0]!, category, color, product, variant };
}

/** Valid order snapshot data; override any field in tests. */
export function orderData(number: string) {
  return {
    number,
    fullName: "Amra Test",
    email: "amra@example.com",
    phone: "+38762555123",
    street: "Demo ulica 5",
    cityName: "Kakanj",
    postalCode: "72240",
    zone: "KAKANJ" as const,
    subtotal: 2990,
    discountTotal: 0,
    shippingFee: 0,
    total: 2990,
  };
}
