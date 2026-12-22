import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { createProductInDb, noHorizontalOverflow, uniqueName } from "./helpers/catalog";
import {
  createVerifiedUser,
  login,
  loginAsAdmin,
  randomIpHeaders,
  uniqueEmail,
  withDb,
} from "./helpers/auth";

test.use({ extraHTTPHeaders: randomIpHeaders() });

const SHOP = [
  "/",
  "/kategorija/zene",
  "/proizvod/basic-pamucna-majica",
  "/novo",
  "/akcija",
  "/pretraga?q=majica",
  "/korpa",
  "/kontakt",
  "/zamjena-i-povrat",
  "/tabela-velicina",
  "/stranica-koje-nema",
  "/prijava",
  "/registracija",
];
const ACCOUNT = ["", "/narudzbe", "/adrese", "/podaci", "/lista-zelja", "/zahtjevi"].map(
  (path) => `/moj-nalog${path}`,
);
const ADMIN = [
  "",
  "/narudzbe",
  "/zamjene",
  "/proizvodi",
  "/proizvodi/novi",
  "/kategorije",
  "/snizenja",
  "/kompleti",
  "/kupci",
  "/pocetna",
  "/zabranjene-rijeci",
  "/emailovi",
  "/postavke",
].map((path) => `/admin${path}`);

/** WCAG A/AA rules on the page as it is now. */
async function checkAccessibility(page: Page, name: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    // Someone else's page: the OpenStreetMap map.
    .exclude('iframe[src*="openstreetmap"]')
    .analyze();
  const found = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`);
  expect.soft(found, `accessibility of ${name}`).toEqual([]);
}

/** Opens each page: WCAG A/AA, no sideways scroll, nothing blocked by the security policy. */
async function check(page: Page, paths: string[]) {
  const blocked: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy/i.test(message.text())) blocked.push(message.text());
  });
  page.on("pageerror", (error) => blocked.push(`${page.url()}: ${error.message}`));

  for (const path of paths) {
    await test.step(path, async () => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      await page.waitForLoadState("networkidle");
      await checkAccessibility(page, path);
      await noHorizontalOverflow(page);
    });
  }
  expect(blocked).toEqual([]);
}

test("shop pages are accessible and load without blocked content", async ({ page }) => {
  test.setTimeout(120_000);
  await check(page, SHOP);
});

test("a full cart and a checkout with errors are accessible", async ({ page }) => {
  const product = await createProductInDb(uniqueName("E2E kvalitet"), 3000);
  await page.goto("/dostava-i-placanje");
  await page.evaluate(
    (variantId) =>
      localStorage.setItem("mavistar.cart.v1", JSON.stringify([{ variantId, quantity: 1 }])),
    product.variantId,
  );
  await check(page, ["/korpa", "/narudzba"]);
  await page.getByRole("button", { name: /Potvrdi narudžbu/ }).click();
  await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible();
  await checkAccessibility(page, "checkout with errors");
  await withDb((db) => db.query(`DELETE FROM "Product" WHERE id = $1`, [product.id]));
});

test("account pages are accessible and load without blocked content", async ({ page }) => {
  test.setTimeout(90_000);
  const email = uniqueEmail("kvalitet");
  await createVerifiedUser(email, "CUSTOMER");
  await login(page, "/prijava?redirect=%2Fmoj-nalog", email);
  await page.waitForURL("/moj-nalog");
  await check(page, ACCOUNT);
});

test("admin pages are accessible and load without blocked content", async ({ page }) => {
  test.setTimeout(150_000);
  await loginAsAdmin(page, "OWNER");
  await check(page, ADMIN);
});
