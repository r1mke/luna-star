/** Catalog admin: who may open it, and that every page fits the screen. */
import { expect, test } from "@playwright/test";

import {
  createVerifiedUser,
  login,
  loginAsAdmin,
  randomIpHeaders,
  uniqueEmail,
  withDb,
} from "./helpers/auth";
import { noHorizontalOverflow, pngFile } from "./helpers/catalog";

test.use({ extraHTTPHeaders: randomIpHeaders() });

const ROUTES = [
  "/admin/proizvodi",
  "/admin/proizvodi/novi",
  "/admin/proizvodi/nepostojeci",
  "/admin/kategorije",
  "/admin/kategorije/nova",
  "/admin/kategorije/nepostojeca",
  "/admin/kategorije/velicine",
  "/admin/kategorije/boje",
  "/admin/snizenja",
  "/admin/snizenja/novo",
  "/admin/snizenja/nepostojece",
  "/admin/kompleti",
  "/admin/kompleti/novi",
  "/admin/kompleti/nepostojeci",
  "/admin/pocetna",
  "/admin/pocetna/nova",
  "/admin/pocetna/pregled",
  "/admin/pocetna/pregled?sve=1",
  "/admin/pocetna/nepostojeca",
  "/admin/zabranjene-rijeci",
];

test("anonymous visitors are sent to the admin login", async ({ page, request }) => {
  for (const route of ROUTES) {
    await page.goto(route);
    await expect(page, route).toHaveURL(/\/admin\/prijava/);
  }
  const upload = await request.post("/admin/proizvodi/upload", {
    multipart: { file: pngFile() },
    maxRedirects: 0,
  });
  expect(upload.status()).toBeGreaterThanOrEqual(300);
  expect(await upload.text()).not.toContain("/api/uploads/");
});

test("customers are refused on every catalog route", async ({ page }) => {
  const email = uniqueEmail("kupac-katalog");
  await createVerifiedUser(email, "CUSTOMER");
  await login(page, "/prijava", email);
  await page.waitForURL((url) => url.pathname !== "/prijava");
  for (const route of ROUTES) {
    await page.goto(route);
    await expect(page, route).toHaveURL(/\/admin\/prijava/);
  }
  const upload = await page.request.post("/admin/proizvodi/upload", {
    multipart: { file: pngFile() },
    maxRedirects: 0,
  });
  expect(upload.status()).toBeGreaterThanOrEqual(300);
  expect(await upload.text()).not.toContain("/api/uploads/");
});

test("every catalog page renders for staff and fits the screen", async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await loginAsAdmin(page);
  const ids = await withDb(async (db) => {
    const first = async (table: string, where = "") =>
      (await db.query<{ id: string }>(`SELECT id FROM "${table}" ${where} LIMIT 1`)).rows[0]!.id;
    const sections = await db.query<{ id: string }>(
      `SELECT DISTINCT ON (type) id FROM "HomepageSection" ORDER BY type, position`,
    );
    return {
      // The widest stock table: a product with sizes S–XXL.
      product: await first(
        "Product",
        `WHERE status = 'PUBLISHED' AND "publishedAt" > '2021-01-01'
         ORDER BY (SELECT count(*) FROM "Variant" v WHERE v."productId" = "Product".id) DESC, id`,
      ),
      category: await first("Category", `WHERE slug = 'zene-haljine'`),
      discount: await first("Discount", `WHERE scope = 'CATEGORIES'`),
      bundle: await first("Bundle", `ORDER BY "createdAt"`),
      sections: sections.rows.map((r) => r.id),
    };
  });
  const pages = [
    ...ROUTES.filter((r) => !r.includes("nepostojec")),
    `/admin/proizvodi/${ids.product}`,
    `/admin/kategorije/${ids.category}`,
    `/admin/snizenja/${ids.discount}`,
    `/admin/kompleti/${ids.bundle}`,
    ...ids.sections.map((id) => `/admin/pocetna/${id}`),
    ...["HERO", "PRODUCT_GRID", "TRUST_BAR"].map((t) => `/admin/pocetna/nova?tip=${t}`),
  ];
  for (const path of pages) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first(), path).toBeVisible();
    await expect(page.getByText("Nešto nije u redu"), path).toHaveCount(0);
    await noHorizontalOverflow(page);
  }
  expect(errors).toEqual([]);
});

test("the product list filters on the server through the URL", async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto("/admin/proizvodi");
  await page.getByLabel("Pretraga").fill("nepostojeci-artikal-xyz");
  await page.getByRole("button", { name: "Prikaži" }).click();
  await expect(page).toHaveURL(/q=nepostojeci-artikal-xyz/);
  await expect(page.getByText("Nema proizvoda za ove filtere.")).toBeVisible();
  await page.getByRole("link", { name: "Poništi filtere" }).click();
  await expect(page).toHaveURL(/\/admin\/proizvodi$/);
  await expect(page.getByLabel("Pretraga")).toHaveValue("");
});
