import { randomBytes, randomUUID } from "node:crypto";

import { hash } from "@node-rs/argon2";
import type { Page } from "@playwright/test";
import "dotenv/config";
import { Client } from "pg";

/** Shared E2E helpers: direct database access and signed-in users. */
export const E2E_PASSWORD = "e2e duga lozinka";

export async function withDb<T>(fn: (db: Client) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    return await fn(db);
  } finally {
    await db.end();
  }
}

export const uniqueEmail = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${randomBytes(3).toString("hex")}@example.com`;

/** Fresh client IP so per-IP rate limits never interfere: `test.use({ extraHTTPHeaders: randomIpHeaders() })`. */
export const randomIpHeaders = () => ({
  "x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
});

/** Inserts a verified user with E2E_PASSWORD and returns its id. */
export async function createVerifiedUser(
  email: string,
  role: "CUSTOMER" | "STAFF" | "OWNER",
): Promise<string> {
  const id = randomUUID();
  const passwordHash = await hash(E2E_PASSWORD);
  await withDb((db) =>
    db.query(
      `INSERT INTO "User" (id, email, name, role, "passwordHash", "emailVerified", "updatedAt")
       VALUES ($1, $2, 'E2E Test', $3, $4, now(), now())`,
      [id, email, role, passwordHash],
    ),
  );
  return id;
}

export async function login(page: Page, path: string, email: string, password = E2E_PASSWORD) {
  await page.goto(path);
  await page.getByLabel("E-mail").fill(email);
  await page.locator("input[name=password]").fill(password);
  await page.getByRole("button", { name: "Prijavi se" }).click();
}

/** Creates a STAFF/OWNER user, signs in and waits for the dashboard. Returns the user id. */
export async function loginAsAdmin(page: Page, role: "STAFF" | "OWNER" = "STAFF"): Promise<string> {
  const email = uniqueEmail(role.toLowerCase());
  const id = await createVerifiedUser(email, role);
  await login(page, "/admin/prijava", email);
  await page.waitForURL("/admin");
  return id;
}
