/**
 * Auth flows against a real PostgreSQL: registration, verification + guest
 * order linking, generic login failures, password reset, guards, rate limits.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { isDatabaseReachable, orderData, truncateAll } from "../testing/db-helpers";

// Session reading is mocked: guards get whatever token the test sets.
const session = vi.hoisted(() => ({ current: null as null | { user: Record<string, unknown> } }));
vi.mock("./config", () => ({ auth: async () => session.current }));

const reachable = await isDatabaseReachable();

const PASSWORD = "moja duga lozinka";
const register = (email: string, overrides: Record<string, unknown> = {}) => ({
  name: "Amra Test",
  email,
  phone: undefined,
  password: PASSWORD,
  confirmPassword: PASSWORD,
  consent: true as const,
  ...overrides,
});

/** Extracts the raw token from the link in an outbox e-mail. */
function tokenFrom(text: string): string {
  const m = /token=([A-Za-z0-9_-]+)/.exec(text);
  if (!m) throw new Error("no token link in e-mail");
  return m[1]!;
}

async function redirectTarget(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (e) {
    const digest = (e as { digest?: string }).digest ?? "";
    if (digest.startsWith("NEXT_REDIRECT")) return digest.split(";")[2]!;
    throw e;
  }
  throw new Error("expected a redirect");
}

describe.skipIf(!reachable)("server/auth", () => {
  let db: typeof import("../db").db;
  let svc: typeof import("./service");
  let guards: typeof import("./guards");
  let outbox: typeof import("../email/send").testOutbox;
  let rl: typeof import("../rate-limit").__testing;
  let ipCounter = 0;
  const ip = () => `10.0.0.${++ipCounter}`;

  beforeAll(async () => {
    ({ db } = await import("../db"));
    svc = await import("./service");
    guards = await import("./guards");
    ({ testOutbox: outbox } = await import("../email/send"));
    ({ __testing: rl } = await import("../rate-limit"));
  });

  beforeEach(async () => {
    await truncateAll(db);
    outbox.clear();
    rl.reset();
    session.current = null;
  });

  afterAll(async () => {
    await truncateAll(db);
  });

  async function verifiedUser(email: string, data: Record<string, unknown> = {}) {
    await svc.registerUser(register(email), { ip: ip() });
    await svc.verifyEmail(tokenFrom(outbox.to(email).at(-1)!.text), PASSWORD, { ip: ip() });
    outbox.clear();
    return db.user.update({ where: { email }, data });
  }

  describe("registration and verification", () => {
    it("register → verify e-mail → earlier guest orders are linked", async () => {
      const email = "amra@example.com";
      await db.order.create({ data: { ...orderData("MS-000001"), email } });
      await db.order.create({ data: { ...orderData("MS-000002"), email } });
      await db.order.create({ data: { ...orderData("MS-000003"), email: "neko@example.com" } });

      expect(await svc.registerUser(register(email), { ip: ip() })).toEqual({ status: "ok" });
      const user = await db.user.findUniqueOrThrow({ where: { email } });
      expect(user.role).toBe("CUSTOMER");
      expect(user.emailVerified).toBeNull();
      expect(user.passwordHash).toMatch(/^\$argon2id\$/);
      // Orders are linked only after the e-mail is verified.
      expect(await db.order.count({ where: { userId: user.id } })).toBe(0);

      const mails = outbox.to(email);
      expect(mails).toHaveLength(1);
      expect(mails[0]!.templateKey).toBe("account.verify-email");
      const raw = tokenFrom(mails[0]!.text);
      // Only the hash is stored.
      expect(await db.authToken.count({ where: { tokenHash: raw } })).toBe(0);

      expect(await svc.verifyEmail(raw, PASSWORD, { ip: ip() })).toEqual({
        status: "ok",
        linkedOrders: 2,
      });
      expect((await db.user.findUniqueOrThrow({ where: { email } })).emailVerified).not.toBeNull();
      expect(await db.order.count({ where: { userId: user.id } })).toBe(2);
      expect(await db.order.count({ where: { userId: null } })).toBe(1);

      // Single use.
      expect(await svc.verifyEmail(raw, PASSWORD, { ip: ip() })).toEqual({ status: "invalid" });
      // The welcome is sent once, by the verification that succeeded.
      expect(outbox.to(email).map((m) => m.templateKey)).toEqual([
        "account.verify-email",
        "account.welcome",
      ]);
      expect(await db.emailLog.count({ where: { to: email, status: "SENT" } })).toBe(2);
    });

    it("concurrent use of one verification link succeeds once", async () => {
      await svc.registerUser(register("dupla@example.com"), { ip: ip() });
      const raw = tokenFrom(outbox.to("dupla@example.com")[0]!.text);
      const results = await Promise.all([
        svc.verifyEmail(raw, PASSWORD, { ip: ip() }),
        svc.verifyEmail(raw, PASSWORD, { ip: ip() }),
      ]);
      expect(results.filter((r) => r.status === "ok")).toHaveLength(1);
    });

    it("duplicate registration answers the same and creates no second user", async () => {
      const email = "postoji@example.com";
      await verifiedUser(email);
      const before = await db.user.findUniqueOrThrow({ where: { email } });

      const second = await svc.registerUser(
        register(email, { password: "druga duga lozinka", confirmPassword: "druga duga lozinka" }),
        { ip: ip() },
      );
      expect(second).toEqual({ status: "ok" });
      expect(await db.user.count({ where: { email } })).toBe(1);
      const after = await db.user.findUniqueOrThrow({ where: { email } });
      expect(after.passwordHash).toBe(before.passwordHash);
      // The owner is told instead.
      expect(outbox.to(email).map((m) => m.templateKey)).toEqual(["auth.already-registered"]);
    });

    it("re-registering an unverified address re-sends the verification link", async () => {
      const email = "nepotvrden@example.com";
      await svc.registerUser(register(email), { ip: ip() });
      await svc.registerUser(register(email), { ip: ip() });
      const mails = outbox.to(email);
      expect(mails.map((m) => m.templateKey)).toEqual([
        "account.verify-email",
        "account.verify-email",
      ]);
      // Only the newest link works.
      expect(await svc.verifyEmail(tokenFrom(mails[0]!.text), PASSWORD, { ip: ip() })).toEqual({
        status: "invalid",
      });
      expect(
        (await svc.verifyEmail(tokenFrom(mails[1]!.text), PASSWORD, { ip: ip() })).status,
      ).toBe("ok");
    });

    it("expired verification links are rejected", async () => {
      const user = await db.user.create({ data: { email: "stari@example.com" } });
      const { generateToken, hashToken } = await import("./tokens");
      const raw = generateToken();
      await db.authToken.create({
        data: {
          userId: user.id,
          type: "EMAIL_VERIFICATION",
          tokenHash: hashToken(raw),
          createdAt: new Date(Date.now() - 2 * 86_400_000),
          expiresAt: new Date(Date.now() - 86_400_000),
        },
      });
      expect(await svc.verifyEmail(raw, PASSWORD, { ip: ip() })).toEqual({ status: "invalid" });
    });

    it("resend verification answers the same for unknown, verified and unverified addresses", async () => {
      await verifiedUser("potvrden@example.com");
      await svc.registerUser(register("ceka@example.com"), { ip: ip() });
      outbox.clear();
      for (const email of ["nema@example.com", "potvrden@example.com", "ceka@example.com"]) {
        expect(await svc.resendVerification(email, { ip: ip() })).toEqual({ status: "ok" });
      }
      expect(outbox.all().map((m) => m.to)).toEqual(["ceka@example.com"]);
    });
  });

  describe("account pre-hijacking", () => {
    const ATTACKER = "napadačeva lozinka";
    const attackerRegisters = (email: string) =>
      svc.registerUser(
        register(email, { name: "Napadač", password: ATTACKER, confirmPassword: ATTACKER }),
        { ip: ip() },
      );

    it("verification needs the registration password; a wrong one consumes nothing and links nothing", async () => {
      const email = "zrtva@example.com";
      await db.order.create({ data: { ...orderData("MS-000010"), email } });
      await attackerRegisters(email);
      const raw = tokenFrom(outbox.to(email)[0]!.text);

      // The victim clicks the link and types their own (different) password.
      expect(await svc.verifyEmail(raw, PASSWORD, { ip: ip() })).toEqual({ status: "invalid" });
      const user = await db.user.findUniqueOrThrow({ where: { email } });
      expect(user.emailVerified).toBeNull();
      expect(await db.order.count({ where: { userId: user.id } })).toBe(0);
      expect(await db.authToken.count({ where: { userId: user.id } })).toBe(1);

      // Whoever chose the password can verify.
      expect(await svc.verifyEmail(raw, ATTACKER, { ip: ip() })).toEqual({
        status: "ok",
        linkedOrders: 1,
      });
    });

    it("re-registering an unverified address keeps the stored password and name", async () => {
      const email = "zrtva2@example.com";
      await attackerRegisters(email);
      const before = await db.user.findUniqueOrThrow({ where: { email } });
      await svc.registerUser(register(email), { ip: ip() });
      const after = await db.user.findUniqueOrThrow({ where: { email } });
      expect(after.passwordHash).toBe(before.passwordHash);
      expect(after.name).toBe("Napadač");
      expect(after.emailVerified).toBeNull();
    });

    it("the owner takes the account back with a password reset: verified, orders linked, attacker sessions end", async () => {
      const email = "zrtva3@example.com";
      await db.order.create({ data: { ...orderData("MS-000011"), email } });
      await attackerRegisters(email);
      // Worst case: the attacker somehow verified and is signed in.
      await svc.verifyEmail(tokenFrom(outbox.to(email)[0]!.text), ATTACKER, { ip: ip() });
      const attacker = await db.user.findUniqueOrThrow({ where: { email } });
      session.current = { user: { id: attacker.id, sv: attacker.sessionVersion } };
      expect(await guards.getCurrentUser()).not.toBeNull();

      outbox.clear();
      await svc.requestPasswordReset(email, { ip: ip() });
      expect(
        await svc.resetPassword(tokenFrom(outbox.to(email)[0]!.text), "vlasnikova nova lozinka"),
      ).toEqual({ status: "ok" });

      expect(await guards.getCurrentUser()).toBeNull();
      expect(
        await svc.authenticate({ email, password: ATTACKER, scope: "customer", ip: ip() }),
      ).toEqual({ status: "invalid" });
      expect(await db.order.count({ where: { userId: attacker.id } })).toBe(1);
    });

    it("reset verifies an unverified account and links its guest orders", async () => {
      const email = "zrtva4@example.com";
      await db.order.create({ data: { ...orderData("MS-000012"), email } });
      await attackerRegisters(email);
      outbox.clear();
      await svc.requestPasswordReset(email, { ip: ip() });
      await svc.resetPassword(tokenFrom(outbox.to(email)[0]!.text), "vlasnikova nova lozinka");
      const user = await db.user.findUniqueOrThrow({ where: { email } });
      expect(user.emailVerified).not.toBeNull();
      expect(await db.order.count({ where: { userId: user.id } })).toBe(1);
      // The attacker's verification link is useless now (password changed).
      expect(await db.authToken.count({ where: { userId: user.id } })).toBeLessThanOrEqual(1);
    });

    it("password attempts on one link are rate limited (5 per 15 min per IP)", async () => {
      const email = "zrtva5@example.com";
      await attackerRegisters(email);
      const raw = tokenFrom(outbox.to(email)[0]!.text);
      const sameIp = "10.7.7.7";
      for (let i = 0; i < 5; i++) {
        expect((await svc.verifyEmail(raw, `pogađam ${i}`, { ip: sameIp })).status).toBe("invalid");
      }
      expect(await svc.verifyEmail(raw, ATTACKER, { ip: sameIp })).toEqual({
        status: "rate_limited",
      });
    });
  });

  describe("login", () => {
    const login = (email: string, password = PASSWORD, scope: "customer" | "admin" = "customer") =>
      svc.authenticate({ email, password, scope, ip: ip() });

    it("verified customer logs in", async () => {
      const user = await verifiedUser("kupac@example.com");
      expect(await login("KUPAC@example.com ")).toEqual({
        status: "ok",
        user: { id: user.id, role: "CUSTOMER", sessionVersion: 0 },
      });
    });

    it("unknown, wrong password, unverified and blocked give the identical result", async () => {
      await verifiedUser("kupac@example.com");
      await verifiedUser("blokiran@example.com", { isBlocked: true });
      await svc.registerUser(register("nepotvrden@example.com"), { ip: ip() });

      const results = [
        await login("nema@example.com"),
        await login("kupac@example.com", "pogrešna lozinka"),
        await login("nepotvrden@example.com"),
        await login("blokiran@example.com"),
      ];
      for (const r of results) expect(r).toEqual({ status: "invalid" });
    });

    it("admin scope accepts only STAFF and OWNER", async () => {
      await verifiedUser("kupac@example.com");
      await verifiedUser("radnik@example.com", { role: "STAFF" });
      await verifiedUser("vlasnik@example.com", { role: "OWNER" });
      expect(await login("kupac@example.com", PASSWORD, "admin")).toEqual({ status: "invalid" });
      expect((await login("radnik@example.com", PASSWORD, "admin")).status).toBe("ok");
      expect((await login("vlasnik@example.com", PASSWORD, "admin")).status).toBe("ok");
    });

    it("rate limits: 5 attempts per e-mail and 10 per IP in 15 minutes", async () => {
      await verifiedUser("meta@example.com");
      for (let i = 0; i < 5; i++) {
        expect((await login("meta@example.com", "pogrešna lozinka")).status).toBe("invalid");
      }
      // Even the right password is refused now.
      expect(await login("meta@example.com")).toEqual({ status: "rate_limited" });

      const sameIp = "192.168.1.1";
      for (let i = 0; i < 10; i++) {
        await svc.authenticate({
          email: `x${i}@example.com`,
          password: "x",
          scope: "customer",
          ip: sameIp,
        });
      }
      expect(
        await svc.authenticate({
          email: "y@example.com",
          password: "x",
          scope: "customer",
          ip: sameIp,
        }),
      ).toEqual({ status: "rate_limited" });
    });

    it("admin login: 5 attempts per IP + e-mail", async () => {
      const adminIp = "172.16.0.1";
      for (let i = 0; i < 5; i++) {
        await svc.authenticate({
          email: "a@example.com",
          password: "x",
          scope: "admin",
          ip: adminIp,
        });
      }
      expect(
        await svc.authenticate({
          email: "a@example.com",
          password: "x",
          scope: "admin",
          ip: adminIp,
        }),
      ).toEqual({ status: "rate_limited" });
    });
  });

  describe("password reset", () => {
    it("token is single-use, sets the password and ends every session", async () => {
      const email = "reset@example.com";
      const user = await verifiedUser(email);
      expect(await svc.requestPasswordReset(email, { ip: ip() })).toEqual({ status: "ok" });
      const mail = outbox.to(email)[0]!;
      expect(mail.templateKey).toBe("account.password-reset");
      const raw = tokenFrom(mail.text);

      expect(await svc.resetPassword(raw, "potpuno nova lozinka")).toEqual({ status: "ok" });
      const after = await db.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(after.sessionVersion).toBe(user.sessionVersion + 1);
      expect(
        await svc.authenticate({ email, password: PASSWORD, scope: "customer", ip: ip() }),
      ).toEqual({
        status: "invalid",
      });
      expect(
        (
          await svc.authenticate({
            email,
            password: "potpuno nova lozinka",
            scope: "customer",
            ip: ip(),
          })
        ).status,
      ).toBe("ok");

      // Second use fails and changes nothing.
      expect(await svc.resetPassword(raw, "još jedna lozinka")).toEqual({ status: "invalid" });
      expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).passwordHash).toBe(
        after.passwordHash,
      );

      // An existing session with the old version is rejected by the guard.
      session.current = { user: { id: user.id, sv: user.sessionVersion } };
      expect(await guards.getCurrentUser()).toBeNull();
    });

    it("expired reset token is rejected", async () => {
      const user = await verifiedUser("istekao@example.com");
      const { generateToken, hashToken } = await import("./tokens");
      const raw = generateToken();
      await db.authToken.create({
        data: {
          userId: user.id,
          type: "PASSWORD_RESET",
          tokenHash: hashToken(raw),
          createdAt: new Date(Date.now() - 2 * 3_600_000),
          expiresAt: new Date(Date.now() - 1000),
        },
      });
      expect(await svc.resetPassword(raw, "potpuno nova lozinka")).toEqual({ status: "invalid" });
    });

    it("a verification token cannot be used as a reset token", async () => {
      await svc.registerUser(register("mix@example.com"), { ip: ip() });
      const raw = tokenFrom(outbox.to("mix@example.com")[0]!.text);
      expect(await svc.resetPassword(raw, "potpuno nova lozinka")).toEqual({ status: "invalid" });
    });

    it("forgot password answers the same for unknown addresses and sends nothing", async () => {
      expect(await svc.requestPasswordReset("nema@example.com", { ip: ip() })).toEqual({
        status: "ok",
      });
      expect(outbox.all()).toHaveLength(0);
    });

    it("forgot password: 3 e-mails per address per hour, then silently nothing", async () => {
      const email = "cesto@example.com";
      await verifiedUser(email);
      for (let i = 0; i < 4; i++) {
        expect(await svc.requestPasswordReset(email, { ip: ip() })).toEqual({ status: "ok" });
      }
      expect(outbox.to(email)).toHaveLength(3);
    });
  });

  describe("guards", () => {
    it("requireAdmin redirects anonymous users and customers to /admin/prijava", async () => {
      expect(await redirectTarget(guards.requireAdmin())).toBe("/admin/prijava");
      const customer = await verifiedUser("kupac@example.com");
      session.current = { user: { id: customer.id, sv: 0 } };
      expect(await redirectTarget(guards.requireAdmin())).toBe("/admin/prijava");
    });

    it("requireAdmin accepts staff; OWNER-only sends staff back to /admin", async () => {
      const staff = await verifiedUser("radnik@example.com", { role: "STAFF" });
      session.current = { user: { id: staff.id, sv: 0 } };
      expect((await guards.requireAdmin()).id).toBe(staff.id);
      expect(await redirectTarget(guards.requireAdmin({ role: "OWNER" }))).toBe("/admin");

      const owner = await verifiedUser("vlasnik@example.com", { role: "OWNER" });
      session.current = { user: { id: owner.id, sv: 0 } };
      expect((await guards.requireAdmin({ role: "OWNER" })).role).toBe("OWNER");
    });

    it("role comes from the database, not the cookie; blocked users lose the session", async () => {
      const user = await verifiedUser("kupac@example.com");
      session.current = { user: { id: user.id, sv: 0, role: "OWNER" } };
      expect(await redirectTarget(guards.requireAdmin())).toBe("/admin/prijava");

      await db.user.update({ where: { id: user.id }, data: { isBlocked: true } });
      expect(await guards.getCurrentUser()).toBeNull();
    });

    it("requireUser sends anonymous users to /prijava with a safe return path", async () => {
      expect(await redirectTarget(guards.requireUser({ returnTo: "/moj-nalog" }))).toBe(
        "/prijava?redirect=%2Fmoj-nalog",
      );
      expect(await redirectTarget(guards.requireUser({ returnTo: "//evil.com" }))).toBe(
        "/prijava?redirect=%2F",
      );
    });
  });

  describe("registration rate limit", () => {
    it("5 registrations per IP per hour", async () => {
      const sameIp = "10.9.9.9";
      for (let i = 0; i < 5; i++) {
        expect(await svc.registerUser(register(`r${i}@example.com`), { ip: sameIp })).toEqual({
          status: "ok",
        });
      }
      expect(await svc.registerUser(register("r5@example.com"), { ip: sameIp })).toEqual({
        status: "rate_limited",
      });
      expect(await db.user.count({ where: { email: "r5@example.com" } })).toBe(0);
    });
  });
});
