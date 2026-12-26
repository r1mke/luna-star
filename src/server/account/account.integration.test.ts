/** Customer account services against a real PostgreSQL. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { LIMITS } from "@/shared/limits";
import type { AddressValues } from "@/shared/schemas/account";

import {
  createVariantFixture,
  isDatabaseReachable,
  orderData,
  truncateAll,
} from "../testing/db-helpers";

vi.mock("next/cache", () => ({ cacheTag: () => {}, cacheLife: () => {} }));

const reachable = await isDatabaseReachable();
const NOW = new Date("2026-12-20T12:00:00Z");

describe.skipIf(!reachable)("customer account", () => {
  let db: typeof import("../db").db;
  let addresses: typeof import("./addresses");
  let orders: typeof import("./orders");
  let profile: typeof import("./profile");
  let wishlist: typeof import("./wishlist");
  let password: typeof import("../auth/password");
  let rl: typeof import("../rate-limit").__testing;
  let userId: string;
  let otherId: string;
  let cityId: string;

  beforeAll(async () => {
    ({ db } = await import("../db"));
    addresses = await import("./addresses");
    orders = await import("./orders");
    profile = await import("./profile");
    wishlist = await import("./wishlist");
    password = await import("../auth/password");
    ({ __testing: rl } = await import("../rate-limit"));
  });
  beforeEach(async () => {
    await truncateAll(db);
    rl.reset();
    const [user, other, city] = await Promise.all([
      db.user.create({
        data: { email: "amra@example.com", name: "Amra Test", phone: "+38762555123" },
      }),
      db.user.create({ data: { email: "druga@example.com" } }),
      db.city.create({ data: { name: "Kakanj", postalCode: "72240", zone: "KAKANJ" } }),
    ]);
    userId = user.id;
    otherId = other.id;
    cityId = city.id;
  });
  afterAll(async () => {
    await truncateAll(db);
  });

  describe("addresses", () => {
    const values = (street: string, isDefault = false): AddressValues => ({
      fullName: "Amra Hodžić",
      phone: "+38761111222",
      street,
      cityId,
      note: undefined,
      isDefault,
    });
    const defaults = async () =>
      (await db.address.findMany({ where: { userId, isDefault: true } })).map((a) => a.street);
    const idOf = async (street: string) =>
      (await db.address.findFirstOrThrow({ where: { street } })).id;

    it("keeps exactly one default through create, update, switch and delete", async () => {
      expect(await addresses.saveAddress(userId, null, values("A"))).toBe("OK");
      expect(await defaults()).toEqual(["A"]); // the first one automatically
      await addresses.saveAddress(userId, null, values("B"));
      expect(await defaults()).toEqual(["A"]);
      await addresses.saveAddress(userId, null, values("C", true));
      expect(await defaults()).toEqual(["C"]);

      // Unchecking the default keeps it.
      await addresses.saveAddress(userId, await idOf("C"), values("C", false));
      expect(await defaults()).toEqual(["C"]);

      expect(await addresses.setDefaultAddress(userId, await idOf("A"))).toBe(true);
      expect(await defaults()).toEqual(["A"]);
      expect(await addresses.deleteAddress(userId, await idOf("A"))).toBe(true);
      expect(await defaults()).toEqual(["C"]); // newest remaining
    });

    it("concurrent default switches and creates leave one default and respect the limit", async () => {
      await Promise.all(
        Array.from({ length: LIMITS.ADDRESSES_MAX + 3 }, (_, i) =>
          addresses.saveAddress(userId, null, values(`Ulica ${i}`, true)),
        ),
      );
      const all = await db.address.findMany({ where: { userId } });
      expect(all).toHaveLength(LIMITS.ADDRESSES_MAX);
      expect(await defaults()).toHaveLength(1);
      await Promise.all(all.map((a) => addresses.setDefaultAddress(userId, a.id)));
      expect(await defaults()).toHaveLength(1);
    });

    it("cannot read or change addresses of other customers", async () => {
      await addresses.saveAddress(userId, null, values("Moja"));
      const id = await idOf("Moja");
      expect(await addresses.getAddress(otherId, id)).toBeNull();
      expect(await addresses.saveAddress(otherId, id, values("Hakovano"))).toBe("NOT_FOUND");
      expect(await addresses.setDefaultAddress(otherId, id)).toBe(false);
      expect(await addresses.deleteAddress(otherId, id)).toBe(false);
      expect(await addresses.listAddresses(otherId)).toEqual([]);
      expect(await db.address.findUnique({ where: { id } })).toMatchObject({ street: "Moja" });
    });

    it("rejects an unknown city", async () => {
      const bad = { ...values("A"), cityId: "nema" };
      expect(await addresses.saveAddress(userId, null, bad)).toBe("INVALID_CITY");
    });

    it("prefills checkout from the default address, otherwise from the profile", async () => {
      expect(await profile.getCheckoutPrefill(userId)).toEqual({
        email: "amra@example.com",
        fullName: "Amra Test",
        phone: "+38762555123",
        street: "",
        cityId: "",
        note: "",
      });
      await addresses.saveAddress(userId, null, values("Demo ulica 5"));
      expect(await profile.getCheckoutPrefill(userId)).toMatchObject({
        fullName: "Amra Hodžić",
        phone: "+38761111222",
        street: "Demo ulica 5",
        cityId,
      });
    });
  });

  describe("orders", () => {
    it("shows only the customer's own orders, without internal data", async () => {
      const { variant, product, color } = await createVariantFixture(db, { stock: 1 });
      const staff = await db.user.create({
        data: { email: "radnik@example.com", name: "Radnik Tajni", role: "STAFF" },
      });
      await db.setting.create({
        data: { key: "shipping.tracking_url", value: "https://kurir.ba/{{trackingNumber}}" },
      });
      await db.order.create({
        data: {
          ...orderData("MS-000001"),
          userId,
          status: "SHIPPED",
          trackingNumber: "EE 1",
          internalNote: "TAJNA bilješka",
          cancelledReason: "TAJNA razlog",
          items: {
            create: {
              variantId: variant.id,
              productId: product.id,
              productName: "Snimljeni naziv",
              colorName: color.name,
              sku: variant.sku,
              unitPrice: 2990,
              finalUnitPrice: 2990,
              quantity: 2,
            },
          },
          events: {
            create: { toStatus: "SHIPPED", actorUserId: staff.id, note: "TAJNA napomena" },
          },
        },
      });
      await db.order.create({ data: { ...orderData("MS-000002"), userId: otherId } });
      await db.order.create({ data: { ...orderData("MS-000003"), userId: null } });

      const list = await orders.listOrders(userId, 99); // clamped to the last page
      expect(list).toMatchObject({
        page: 1,
        total: 1,
        items: [{ number: "MS-000001", pieces: 2 }],
      });
      expect(await orders.getOrder(userId, "MS-000002", NOW)).toBeNull();
      expect(await orders.getOrder(userId, "MS-000003", NOW)).toBeNull();
      expect(await orders.getOrder(userId, "' OR 1=1", NOW)).toBeNull();

      const order = await orders.getOrder(userId, "MS-000001", NOW);
      expect(order).toMatchObject({
        items: [{ productName: "Snimljeni naziv", quantity: 2 }],
        tracking: { courierName: "EuroExpress", url: "https://kurir.ba/EE%201" },
        events: [{ status: "SHIPPED" }],
        availability: { ok: false, reason: "NOT_DELIVERED" },
      });
      const json = JSON.stringify(order);
      expect(json).not.toMatch(/TAJNA|Tajni/);
      expect(json).not.toContain(staff.id);
    });
  });

  describe("password", () => {
    const OLD = "stara duga lozinka";
    const NEW = "nova duga lozinka";
    beforeEach(async () => {
      await db.user.update({
        where: { id: userId },
        data: { passwordHash: await password.hashPassword(OLD) },
      });
    });
    const read = () => db.user.findUniqueOrThrow({ where: { id: userId } });

    it("requires the current password and ends all sessions", async () => {
      await db.authToken.create({
        data: {
          userId,
          type: "PASSWORD_RESET",
          tokenHash: "a".repeat(64),
          expiresAt: new Date(Date.now() + 60_000),
        },
      });
      expect(await profile.changePassword(userId, "pogrešna", NEW)).toBe("WRONG_PASSWORD");
      expect((await read()).sessionVersion).toBe(0);

      expect(await profile.changePassword(userId, OLD, NEW)).toBe("OK");
      const user = await read();
      expect(user.sessionVersion).toBe(1);
      expect(await password.verifyPassword(user.passwordHash!, NEW)).toBe(true);
      expect(await db.authToken.count({ where: { userId } })).toBe(0);
    });

    it("limits guessing, also for the right password", async () => {
      for (let i = 0; i < 5; i++) await profile.changePassword(userId, "pogrešna", NEW);
      expect(await profile.changePassword(userId, OLD, NEW)).toBe("RATE_LIMITED");
      expect((await read()).sessionVersion).toBe(0);
    });

    it("concurrent changes from the same password: one wins", async () => {
      const results = await Promise.all([
        profile.changePassword(userId, OLD, NEW),
        profile.changePassword(userId, OLD, "treća duga lozinka"),
      ]);
      expect(results.sort()).toEqual(["OK", "WRONG_PASSWORD"]);
      expect((await read()).sessionVersion).toBe(1);
    });
  });

  describe("wishlist", () => {
    it("saves idempotently per customer and hides unpublished products", async () => {
      const { product } = await createVariantFixture(db, { stock: 1 });
      const results = await Promise.all([
        wishlist.setWishlist(userId, product.id, true),
        wishlist.setWishlist(userId, product.id, true),
      ]);
      expect(results).toEqual(["OK", "OK"]);
      expect(await wishlist.getWishlistIds(userId)).toEqual([product.id]);
      expect(await wishlist.getWishlistIds(otherId)).toEqual([]);
      expect(await wishlist.getWishlist(userId, NOW)).toMatchObject([
        { id: product.id, finalPrice: 2990 },
      ]);

      // Another customer's removal changes nothing here.
      await wishlist.setWishlist(otherId, product.id, false);
      expect(await wishlist.getWishlistIds(userId)).toHaveLength(1);

      await db.product.update({ where: { id: product.id }, data: { status: "ARCHIVED" } });
      expect(await wishlist.getWishlist(userId, NOW)).toEqual([]);
      expect(await wishlist.setWishlist(otherId, product.id, true)).toBe("NOT_FOUND");
      expect(await wishlist.setWishlist(userId, product.id, false)).toBe("OK");
      expect(await db.wishlistItem.count()).toBe(0);
    });
  });
});
