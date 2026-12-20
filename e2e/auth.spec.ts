import { createHash, randomBytes, randomUUID } from "node:crypto";

import { hash } from "@node-rs/argon2";
import { expect, test, type Page } from "@playwright/test";
import "dotenv/config";
import { Client } from "pg";

/**
 * Customer and admin auth flows against the running app.
 * Verification links are hashed at rest, so the spec issues its own token
 * straight in the database (instead of reading an e-mail) and opens the link.
 */
const PASSWORD = "e2e duga lozinka";

async function withDb<T>(fn: (db: Client) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    return await fn(db);
  } finally {
    await db.end();
  }
}

const uniqueEmail = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${randomBytes(3).toString("hex")}@example.com`;

/** Fresh client IP per test so the per-IP rate limits never interfere between runs. */
test.use({
  extraHTTPHeaders: { "x-forwarded-for": `10.${[1, 2, 3].map(() => randomBytes(1)[0]).join(".")}` },
});

async function issueVerificationToken(email: string): Promise<string> {
  const raw = randomBytes(32).toString("base64url");
  await withDb(async (db) => {
    const { rows } = await db.query<{ id: string }>(`SELECT id FROM "User" WHERE email = $1`, [
      email,
    ]);
    expect(rows, "registration must create the user").toHaveLength(1);
    await db.query(
      `INSERT INTO "AuthToken" (id, "userId", type, "tokenHash", "expiresAt")
       VALUES ($1, $2, 'EMAIL_VERIFICATION', $3, now() + interval '1 hour')`,
      [randomUUID(), rows[0]!.id, createHash("sha256").update(raw).digest("hex")],
    );
  });
  return raw;
}

async function createVerifiedUser(email: string, role: "CUSTOMER" | "STAFF" | "OWNER") {
  const passwordHash = await hash(PASSWORD);
  await withDb((db) =>
    db.query(
      `INSERT INTO "User" (id, email, name, role, "passwordHash", "emailVerified", "updatedAt")
       VALUES ($1, $2, 'E2E Test', $3, $4, now(), now())`,
      [randomUUID(), email, role, passwordHash],
    ),
  );
}

async function login(page: Page, path: string, email: string, password = PASSWORD) {
  await page.goto(path);
  await page.getByLabel("E-mail").fill(email);
  await page.locator("input[name=password]").fill(password);
  await page.getByRole("button", { name: "Prijavi se" }).click();
}

test.describe("customer account", () => {
  test("register → verify e-mail → login → logout", async ({ page, context }) => {
    const email = uniqueEmail("registracija");

    await page.goto(`/registracija?email=${encodeURIComponent(email)}`);
    await expect(page.getByRole("heading", { level: 1, name: "Napravite nalog" })).toBeVisible();
    await expect(page.getByLabel("E-mail")).toHaveValue(email);

    // Client-side validation (same zod schema as the server).
    await page.getByRole("button", { name: "Napravi nalog" }).click();
    await expect(page.getByText("Potrebna je vaša saglasnost za otvaranje naloga")).toBeVisible();

    await page.getByLabel("Ime i prezime").fill("Amra Test");
    await page.locator("input[name=password]").fill(PASSWORD);
    await page.getByLabel("Ponovite lozinku").fill(PASSWORD);
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Napravi nalog" }).click();
    await expect(
      page.getByText("Ako adresa nije već registrovana, poslali smo vam e-mail za potvrdu."),
    ).toBeVisible();

    // Not verified yet: generic error.
    await login(page, "/prijava", email);
    await expect(page.getByRole("alert").filter({ hasText: /./ })).toHaveText(
      "Pogrešan e-mail ili lozinka.",
    );

    const token = await issueVerificationToken(email);
    await page.goto(`/potvrda-emaila?token=${token}`);
    // Verification needs the registration password (pre-hijacking defence).
    await page.locator("input[name=password]").fill("neka druga lozinka");
    await page.getByRole("button", { name: "Potvrdi e-mail" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /./ })).toContainText(
      "Pogrešna lozinka",
    );
    await page.locator("input[name=password]").fill(PASSWORD);
    await page.getByRole("button", { name: "Potvrdi e-mail" }).click();
    await expect(page.getByText("E-mail adresa je potvrđena.")).toBeVisible();

    await login(page, "/prijava?redirect=%2F", email);
    await page.waitForURL("/");
    const cookies = await context.cookies();
    const session = cookies.find((c) => c.name.endsWith("authjs.session-token"));
    expect(session, "session cookie").toBeDefined();
    expect(session!.httpOnly).toBe(true);
    expect(session!.sameSite).toBe("Lax");

    await page.goto("/odjava");
    await page.getByRole("button", { name: "Odjavi se" }).click();
    await page.waitForURL("/");
    expect((await context.cookies()).some((c) => c.name.endsWith("authjs.session-token"))).toBe(
      false,
    );
  });

  test("unknown verification link shows an error and offers a new one", async ({ page }) => {
    await page.goto(`/potvrda-emaila?token=${"x".repeat(43)}`);
    await page.locator("input[name=password]").fill(PASSWORD);
    await page.getByRole("button", { name: "Potvrdi e-mail" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /./ })).toContainText(
      "link nije ispravan",
    );
    await expect(page.getByRole("link", { name: "Pošaljite novi link" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Postavite novu" })).toHaveAttribute(
      "href",
      "/zaboravljena-lozinka",
    );
  });

  test("forgot password gives the same answer for any address", async ({ page }) => {
    await page.goto("/zaboravljena-lozinka");
    await page.getByLabel("E-mail").fill(uniqueEmail("nepostojeci"));
    await page.getByRole("button", { name: "Pošalji link" }).click();
    await expect(page.getByRole("status")).toContainText("Ako postoji nalog s ovom adresom");
  });

  test("login ignores an off-site redirect", async ({ page }) => {
    const email = uniqueEmail("redirect");
    await createVerifiedUser(email, "CUSTOMER");
    await login(page, "/prijava?redirect=%2F%2Fevil.com", email);
    await page.waitForURL("/");
    expect(new URL(page.url()).host).toBe(new URL(test.info().project.use.baseURL!).host);
  });
});

test.describe("admin access", () => {
  test("anonymous /admin redirects to /admin/prijava", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/prijava\?redirect=%2Fadmin$/);
    await expect(page.getByRole("heading", { level: 1, name: "Administracija" })).toBeVisible();
  });

  test("a customer cannot use the admin login nor reach /admin", async ({ page }) => {
    const email = uniqueEmail("kupac");
    await createVerifiedUser(email, "CUSTOMER");

    await login(page, "/admin/prijava", email);
    await expect(page.getByRole("alert").filter({ hasText: /./ })).toHaveText(
      "Pogrešan e-mail ili lozinka.",
    );

    await login(page, "/prijava", email);
    await page.waitForURL("/");
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/prijava/);
  });

  test("staff logs in to the admin panel", async ({ page }) => {
    const email = uniqueEmail("radnik");
    await createVerifiedUser(email, "STAFF");
    // An off-site ?redirect= cannot leave /admin.
    await login(page, "/admin/prijava?redirect=%2F%2Fevil.com%2Fadmin", email);
    await page.waitForURL("/admin");
    await expect(page.getByRole("heading", { level: 1, name: "Admin panel" })).toBeVisible();
  });
});
