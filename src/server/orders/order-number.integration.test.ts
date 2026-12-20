import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { isDatabaseReachable } from "../testing/db-helpers";

const reachable = await isDatabaseReachable();

describe.skipIf(!reachable)("nextOrderNumber", () => {
  let db: typeof import("../db").db;
  let nextOrderNumber: typeof import("./order-number").nextOrderNumber;

  beforeAll(async () => {
    ({ db } = await import("../db"));
    ({ nextOrderNumber } = await import("./order-number"));
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  const toInt = (number: string) => Number(number.replace(/^MS-/, ""));

  it("returns MS-###### numbers", async () => {
    expect(await nextOrderNumber(db)).toMatch(/^MS-\d{6,}$/);
  });

  it("is unique and gap-free under concurrency (no rollbacks)", async () => {
    const numbers = await Promise.all(
      Array.from({ length: 50 }, () => db.$transaction((tx) => nextOrderNumber(tx))),
    );
    const values = numbers.map(toInt).sort((a, b) => a - b);

    expect(new Set(values).size).toBe(50);
    expect(values.at(-1)! - values[0]!).toBe(49);
  });

  it("keeps increasing after a rolled-back transaction", async () => {
    const before = toInt(await nextOrderNumber(db));
    await expect(
      db.$transaction(async (tx) => {
        await nextOrderNumber(tx);
        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");
    expect(toInt(await nextOrderNumber(db))).toBeGreaterThan(before);
  });
});
