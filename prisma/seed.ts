/**
 * Database seed: `npm run db:seed` (= `prisma db seed`).
 *
 * Idempotent and non-destructive: only creates what is missing, never
 * overwrites rows that may have been edited in the admin, never deletes.
 *
 * - Base data (always): size systems, categories, colors, cities, settings,
 *   banned words, e-mail templates, homepage sections.
 * - Test catalog (products, variants, images, discounts, bundle): controlled
 *   by SEED_CATALOG="true" | "false". Default: true, except on Vercel
 *   production (VERCEL_ENV=production) where it defaults to false.
 */
import "dotenv/config";

import path from "node:path";
import { fileURLToPath } from "node:url";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";
import { seedBase } from "./seed/base";
import { seedCatalog } from "./seed/catalog";
import { seedHomepage } from "./seed/homepage";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function shouldSeedCatalog(env: NodeJS.ProcessEnv = process.env): boolean {
  const flag = env.SEED_CATALOG?.trim().toLowerCase();
  if (flag === "true" || flag === "1") return true;
  if (flag === "false" || flag === "0") return false;
  return env.VERCEL_ENV !== "production";
}

async function counts(db: PrismaClient) {
  const [sizeSystems, sizes, categories, colors, cities, settings, bannedWords, emailTemplates] =
    await Promise.all([
      db.sizeSystem.count(),
      db.size.count(),
      db.category.count(),
      db.color.count(),
      db.city.count(),
      db.setting.count(),
      db.bannedWord.count(),
      db.emailTemplate.count(),
    ]);
  const [homepageSections, products, productImages, variants, stockMovements, discounts, bundles] =
    await Promise.all([
      db.homepageSection.count(),
      db.product.count(),
      db.productImage.count(),
      db.variant.count(),
      db.stockMovement.count(),
      db.discount.count(),
      db.bundle.count(),
    ]);
  return {
    sizeSystems,
    sizes,
    categories,
    colors,
    cities,
    settings,
    bannedWords,
    emailTemplates,
    homepageSections,
    products,
    productImages,
    variants,
    stockMovements,
    discounts,
    bundles,
  };
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

  try {
    const before = await counts(db);
    const withCatalog = shouldSeedCatalog();

    await seedBase(db);
    if (withCatalog) await seedCatalog(db, root);
    await seedHomepage(db);

    const after = await counts(db);
    console.log(`Seed done (catalog: ${withCatalog ? "yes" : "no"}).`);
    console.table(
      Object.fromEntries(
        Object.keys(after).map((k) => {
          const key = k as keyof typeof after;
          return [key, { before: before[key], after: after[key], added: after[key] - before[key] }];
        }),
      ),
    );
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
