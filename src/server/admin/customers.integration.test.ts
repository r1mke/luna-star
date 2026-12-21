/** Flag/block permissions and settings storage against a real PostgreSQL. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { createUser } from "../orders/admin-test-fixtures";
import { isDatabaseReachable, truncateAll } from "../testing/db-helpers";

vi.mock("next/cache", () => ({ cacheTag: () => {}, cacheLife: () => {} }));

const reachable = await isDatabaseReachable();

describe.skipIf(!reachable)("admin customers and settings", () => {
  let db: typeof import("../db").db;
  let moderation: typeof import("./customers-moderation");

  beforeAll(async () => {
    ({ db } = await import("../db"));
    moderation = await import("./customers-moderation");
  });
  beforeEach(() => truncateAll(db));
  afterAll(() => truncateAll(db));

  it("blocks and unblocks a customer, ending sessions each time", async () => {
    const [staff, customer] = [await createUser(db, "STAFF"), await createUser(db)];
    const set = (blocked: boolean) =>
      moderation.setCustomerBlocked({ userId: customer.id, blocked }, staff);
    const load = () => db.user.findUniqueOrThrow({ where: { id: customer.id } });

    expect(await set(true)).toMatchObject({ ok: true });
    expect(await load()).toMatchObject({ isBlocked: true, sessionVersion: 1 });
    expect(await set(true)).toMatchObject({ code: "STALE" });
    expect(await set(false)).toMatchObject({ ok: true });
    expect(await load()).toMatchObject({ isBlocked: false, sessionVersion: 2 });
  });

  it("protects the own account and admin accounts from staff", async () => {
    const [staff, otherStaff, owner] = [
      await createUser(db, "STAFF"),
      await createUser(db, "STAFF"),
      await createUser(db, "OWNER"),
    ];
    const block = (userId: string, actor: typeof staff) =>
      moderation.setCustomerBlocked({ userId, blocked: true }, actor);
    expect(await block(staff.id, staff)).toMatchObject({ code: "FORBIDDEN_SELF" });
    expect(await block(owner.id, owner)).toMatchObject({ code: "FORBIDDEN_SELF" });
    expect(await block(owner.id, staff)).toMatchObject({ code: "FORBIDDEN_ADMIN" });
    expect(await block(otherStaff.id, staff)).toMatchObject({ code: "FORBIDDEN_ADMIN" });
    expect(await db.user.count({ where: { isBlocked: true } })).toBe(0);
    expect(await block(staff.id, owner)).toMatchObject({ ok: true });
  });

  it("flags with a reason and clears it", async () => {
    const [staff, customer] = [await createUser(db, "STAFF"), await createUser(db)];
    const flag = (flagged: boolean, reason: string | null) =>
      moderation.setCustomerFlag({ userId: customer.id, flagged, reason }, staff);
    await flag(true, "Ne javlja se");
    const load = () => db.user.findUniqueOrThrow({ where: { id: customer.id } });
    expect(await load()).toMatchObject({ isFlagged: true, flaggedReason: "Ne javlja se" });
    await flag(false, null);
    expect(await load()).toMatchObject({ isFlagged: false, flaggedReason: null });
  });

  it("stores settings so that shop reads get the same values", async () => {
    const { saveSettings, getSettingsForEdit } = await import("./settings");
    const values = {
      kakanjFee: 0,
      bihFee: 1250,
      freeShippingThreshold: null,
      courierName: "Kurir",
      trackingUrl: "https://kurir.example/{{trackingNumber}}",
      stockLowThreshold: 2,
      exchangeWindowDays: 21,
      shopName: "Luna Star",
      shopStreet: "Ulica 1",
      shopPostalCode: "72240",
      shopCity: "Kakanj",
      shopPhone: "060 000 000",
      shopHours: "Pon–pet",
      adminEmail: "admin@example.com",
    };
    await saveSettings(values);
    expect(await getSettingsForEdit()).toMatchObject({
      shipping: { bihFee: 1250, freeShippingThreshold: null, courierName: "Kurir" },
      exchangeWindowDays: 21,
      adminNotificationEmail: "admin@example.com",
    });
    await saveSettings({ ...values, freeShippingThreshold: 15_000 });
    expect((await getSettingsForEdit()).shipping.freeShippingThreshold).toBe(15_000);
  });
});
