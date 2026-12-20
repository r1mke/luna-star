import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    // Idempotent, non-destructive seed (see prisma/seed.ts). SEED_CATALOG controls the test catalog.
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Not using env() so `prisma generate` works without a database URL (e.g. postinstall in CI).
    url: process.env.DATABASE_URL ?? "",
  },
});
