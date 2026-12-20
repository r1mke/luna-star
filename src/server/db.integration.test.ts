/**
 * Integration tests against a real PostgreSQL (DATABASE_URL, e.g. docker compose).
 * Skipped automatically when the database is not reachable.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LIMITS } from "@/shared/limits";

const TEST_PREFIX = "itest.";

async function isDatabaseReachable(): Promise<boolean> {
  if (!process.env.DATABASE_URL) return false;
  try {
    const { db } = await import("./db");
    await db.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

const reachable = await isDatabaseReachable();
if (!reachable) {
  console.warn("[integration] DATABASE_URL not reachable – skipping DB integration tests.");
}

describe.skipIf(!reachable)("database (Setting)", () => {
  let db: typeof import("./db").db;

  beforeAll(async () => {
    ({ db } = await import("./db"));
    await db.setting.deleteMany({ where: { key: { startsWith: TEST_PREFIX } } });
  });

  afterAll(async () => {
    await db.setting.deleteMany({ where: { key: { startsWith: TEST_PREFIX } } });
    await db.$disconnect();
  });

  it("upserts and reads a setting", async () => {
    const key = `${TEST_PREFIX}greeting`;
    await db.setting.upsert({ where: { key }, create: { key, value: "Zdravo" }, update: {} });
    await db.setting.upsert({
      where: { key },
      create: { key, value: "Zdravo" },
      update: { value: "Dobro došli" },
    });

    const row = await db.setting.findUnique({ where: { key } });
    expect(row?.value).toBe("Dobro došli");
    expect(row?.updatedAt).toBeInstanceOf(Date);
  });

  it("database rejects a key longer than SETTING_KEY_MAX even when the app is bypassed", async () => {
    const key = TEST_PREFIX + "k".repeat(LIMITS.SETTING_KEY_MAX);
    await expect(db.setting.create({ data: { key, value: "x" } })).rejects.toThrow();
    expect(await db.setting.findUnique({ where: { key } })).toBeNull();
  });

  it("database rejects a value longer than SETTING_VALUE_MAX", async () => {
    const key = `${TEST_PREFIX}long-value`;
    await expect(
      db.setting.create({ data: { key, value: "v".repeat(LIMITS.SETTING_VALUE_MAX + 1) } }),
    ).rejects.toThrow();
  });
});
