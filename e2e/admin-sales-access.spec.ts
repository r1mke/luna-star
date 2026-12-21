import { expect, test } from "@playwright/test";

import {
  createOrder,
  createProduct,
  createRequest,
  expectNoSidewaysScroll,
} from "./helpers/admin-sales";
import {
  createVerifiedUser,
  login,
  loginAsAdmin,
  randomIpHeaders,
  uniqueEmail,
  withDb,
} from "./helpers/auth";

/** Who may open what, navigation, customers, reports and settings. */
test.use({ extraHTTPHeaders: randomIpHeaders() });

const CSV_URL = "/api/admin/izvjestaji?vrsta=promet";

/** Every admin route of the sales part, with real records behind the dynamic ones. */
async function salesRoutes(): Promise<string[]> {
  const product = await createProduct(1, 1);
  const order = await createOrder(product, { status: "DELIVERED" });
  const requestId = await createRequest(order, product, "EXCHANGE");
  const userId = await createVerifiedUser(uniqueEmail("meta"), "CUSTOMER");
  return [
    "/admin",
    "/admin/narudzbe",
    `/admin/narudzbe/${order.id}`,
    `/admin/narudzbe/${order.id}/otpremnica`,
    "/admin/zamjene",
    `/admin/zamjene/${requestId}`,
    "/admin/kupci",
    `/admin/kupci/${userId}`,
    "/admin/izvjestaji",
    "/admin/postavke",
  ];
}

test("anonymous visitors are refused everywhere", async ({ page, request }) => {
  for (const route of await salesRoutes()) {
    await page.goto(route);
    await expect(page, route).toHaveURL(/\/admin\/prijava/);
  }
  const csv = await request.get(CSV_URL);
  expect(csv.status()).toBe(401);
});

test("customers are refused everywhere", async ({ page }) => {
  const email = uniqueEmail("kupac");
  await createVerifiedUser(email, "CUSTOMER");
  await login(page, "/prijava", email);
  await page.waitForURL("/");
  for (const route of await salesRoutes()) {
    await page.goto(route);
    await expect(page, route).toHaveURL(/\/admin\/prijava/);
  }
  expect((await page.request.get(CSV_URL)).status()).toBe(403);
});

test("a demoted admin with a still valid cookie is refused by the pages themselves", async ({
  page,
}) => {
  // The proxy only sees the cookie, which still says STAFF.
  const id = await loginAsAdmin(page);
  const routes = await salesRoutes();
  await withDb((db) => db.query(`UPDATE "User" SET role = 'CUSTOMER' WHERE id = $1`, [id]));
  for (const route of routes) {
    await page.goto(route);
    await expect(page, route).toHaveURL(/\/admin\/prijava/);
  }
  expect((await page.request.get(CSV_URL)).status()).toBe(403);
});

test("staff use every page except settings", async ({ page }, testInfo) => {
  await loginAsAdmin(page, "STAFF");
  const routes = (await salesRoutes()).filter((route) => route !== "/admin/postavke");
  for (const route of routes) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 }), route).toBeVisible();
    await expect(page).toHaveURL(route);
    await expectNoSidewaysScroll(page);
  }

  await page.goto("/admin/postavke");
  await page.waitForURL("/admin");
  await expect(page.getByRole("heading", { level: 1, name: "Pregled" })).toBeVisible();

  // Navigation: drawer on phone and tablet, sidebar on desktop.
  if (testInfo.project.name !== "desktop") {
    await page.getByRole("button", { name: "Otvori meni" }).click();
  }
  const nav = page.getByRole("navigation", { name: "Admin navigacija" });
  await expect(nav.getByRole("link", { name: "Pregled" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Postavke" })).toHaveCount(0);
  await nav.getByRole("link", { name: "Kupci" }).click();
  await page.waitForURL("/admin/kupci");
  await expect(page.getByRole("heading", { level: 1, name: "Kupci" })).toBeVisible();
});

test("signing out ends the session", async ({ page }, testInfo) => {
  await loginAsAdmin(page);
  if (testInfo.project.name !== "desktop") {
    await page.getByRole("button", { name: "Otvori meni" }).click();
  }
  await page.getByRole("button", { name: "Odjavi se" }).click();
  await page.waitForURL(/\/admin\/prijava/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/prijava/);
});

test("blocking a customer ends their session; own account cannot be blocked", async ({
  page,
  browser,
}) => {
  const email = uniqueEmail("blokiran");
  const userId = await createVerifiedUser(email, "CUSTOMER");
  const staffId = await loginAsAdmin(page);

  await page.goto(`/admin/kupci?q=${encodeURIComponent(email)}`);
  await page.getByRole("link", { name: "E2E Test" }).click();
  await page.waitForURL(`/admin/kupci/${userId}`);
  await page.getByRole("button", { name: "Označi kupca" }).click();
  await expect(page.getByText("Obavezno polje")).toBeVisible();
  await page.getByLabel("Razlog oznake").fill("Ne javlja se na telefon");
  await page.getByRole("button", { name: "Označi kupca" }).click();
  await expect(page.getByText("Kupac je označen.")).toBeVisible();
  await page.getByRole("button", { name: "Blokiraj nalog" }).click();
  await expect(page.getByText("Nalog je blokiran")).toBeVisible();

  const context = await browser.newContext({ extraHTTPHeaders: randomIpHeaders() });
  const customer = await context.newPage();
  await login(customer, new URL("/prijava", page.url()).toString(), email);
  await expect(customer.getByText("Pogrešan e-mail ili lozinka.")).toBeVisible();
  await context.close();

  await page.goto(`/admin/kupci/${staffId}`);
  await expect(page.getByText("Ovo je vaš nalog.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Blokiraj nalog" })).toHaveCount(0);
});

test("reports export CSV with BOM and semicolons", async ({ page }) => {
  await createOrder(await createProduct(1, 1), { status: "DELIVERED" });
  await loginAsAdmin(page);
  await page.goto("/admin/izvjestaji");
  await expect(page.getByRole("heading", { level: 2, name: "Promet po periodu" })).toBeVisible();
  const href = await page
    .getByRole("link", { name: "Izvezi CSV: Promet po periodu" })
    .getAttribute("href");
  const response = await page.request.get(href!);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/csv");
  expect(response.headers()["cache-control"]).toContain("no-store");
  const body = await response.body();
  expect([...body.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  expect(body.toString("utf8")).toContain("Period;Narudžbi;Artikli (KM)");
  expect((await page.request.get("/api/admin/izvjestaji?vrsta=nema")).status()).toBe(400);
});

test("the owner edits settings; invalid values are explained", async ({ page }) => {
  await loginAsAdmin(page, "OWNER");
  await page.goto("/admin/postavke");
  const save = page.getByRole("button", { name: "Spremi postavke" });
  const tracking = page.getByLabel("Link za praćenje pošiljke");
  await tracking.fill("http://kurir.example/prati");
  await page.getByLabel("Dostava ostatak BiH (KM)").fill("deset");
  await save.click();
  await expect(page.getByText("Unesite https adresu")).toBeVisible();
  await expect(page.getByText("Unesite iznos u KM, npr. 10 ili 10,50")).toBeVisible();

  // Other specs read the shipping fee at the same time, so its value stays 10 KM.
  await tracking.fill("https://kurir.example/prati?broj={{trackingNumber}}");
  await page.getByLabel("Dostava ostatak BiH (KM)").fill("10");
  await save.click();
  await expect(page.getByText("Postavke su spremljene.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Dostava ostatak BiH (KM)")).toHaveValue("10,00");
  await expect(tracking).toHaveValue("https://kurir.example/prati?broj={{trackingNumber}}");
  await expectNoSidewaysScroll(page);
});
