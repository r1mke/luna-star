/**
 * Cart → checkout → confirmation against the seeded database. Needs
 * DATABASE_URL (to pick an in-stock variant); skipped against remote
 * deployments (a non-localhost PLAYWRIGHT_BASE_URL).
 */
import "dotenv/config";

import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";

import { formatKM } from "../src/shared/format";

const baseUrl = process.env.PLAYWRIGHT_BASE_URL;
const remote = !!baseUrl && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(baseUrl);
const CART_KEY = "mavistar.cart.v1";

type Pick = { id: string; price: number; name: string };

/**
 * The in-stock published variant with the most stock whose product is in no
 * discount or bundle, so its cart price is exactly its DB price.
 */
async function pickVariant(): Promise<Pick> {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query<Pick>(`
      SELECT v.id, COALESCE(v."priceOverride", p."basePrice") AS price, p.name
      FROM "Variant" v
      JOIN "Product" p ON p.id = v."productId"
      JOIN "Category" c ON c.id = p."categoryId"
      LEFT JOIN "Category" c2 ON c2.id = c."parentId"
      WHERE p.status = 'PUBLISHED' AND v.stock >= 3
        AND NOT EXISTS (SELECT 1 FROM "DiscountProduct" dp WHERE dp."productId" = p.id)
        AND NOT EXISTS (SELECT 1 FROM "BundleItem" bi WHERE bi."productId" = p.id)
        AND NOT EXISTS (
          SELECT 1 FROM "DiscountCategory" dc
          WHERE dc."categoryId" IN (c.id, c."parentId", c2."parentId")
        )
        AND NOT EXISTS (SELECT 1 FROM "Discount" d WHERE d.scope = 'ALL' AND d.active)
      ORDER BY v.stock DESC, v.id
      LIMIT 1`);
    if (!rows[0]) throw new Error("No suitable in-stock variant in the database (seed it)");
    return rows[0];
  } finally {
    await client.end();
  }
}

async function seedCart(page: Page, lines: unknown) {
  await page.goto("/dostava-i-placanje");
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key!, value!),
    [CART_KEY, JSON.stringify(lines)],
  );
}

test.describe("cart and checkout", () => {
  test.skip(remote, "needs direct database access");
  // Each test gets its own client IP so the order rate limit (5 / 10 min per IP)
  // can't fail runs with retries or multiple viewports.
  test.use({
    extraHTTPHeaders: {
      "x-forwarded-for": `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`,
    },
  });

  let variant: Pick;
  test.beforeAll(async () => {
    variant = await pickVariant();
  });

  test("empty cart shows a friendly state", async ({ page }) => {
    await page.goto("/korpa");
    await expect(page.getByRole("heading", { level: 1, name: "Korpa" })).toBeVisible();
    await expect(page.getByTestId("cart-empty")).toBeVisible();
  });

  test("cart shows server prices and ignores prices stored in the browser", async ({ page }) => {
    await seedCart(page, [{ variantId: variant.id, quantity: 2, price: 1, total: 1 }]);
    await page.goto("/korpa");

    const item = page.getByTestId("cart-item");
    await expect(item).toHaveCount(1);
    await expect(item).toContainText(variant.name);
    await expect(item).toContainText(formatKM(variant.price * 2));
    await expect(page.getByTestId("cart-total")).toHaveText(formatKM(variant.price * 2));

    // Quantity stepper re-prices on the server.
    await item.getByRole("button", { name: "Smanji količinu" }).click();
    await expect(page.getByTestId("cart-total")).toHaveText(formatKM(variant.price));
  });

  test("unknown variants are flagged with a one-click fix", async ({ page }) => {
    await seedCart(page, [
      { variantId: variant.id, quantity: 1 },
      { variantId: "nepostojeci-artikal", quantity: 1 },
    ]);
    await page.goto("/korpa");
    const bad = page.locator('[data-testid="cart-item"][data-status="unavailable"]');
    await expect(bad).toContainText("više nije dostupan");
    await expect(page.getByRole("link", { name: "Nastavi na narudžbu" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await bad.getByRole("alert").getByRole("button", { name: "Ukloni" }).click();
    await expect(page.getByTestId("cart-item")).toHaveCount(1);
    await expect(page.getByRole("link", { name: "Nastavi na narudžbu" })).not.toHaveAttribute(
      "aria-disabled",
    );
  });

  test("validation errors are shown in Bosnian", async ({ page }) => {
    await seedCart(page, [{ variantId: variant.id, quantity: 1 }]);
    await page.goto("/narudzba");
    const submit = page.getByRole("button", { name: /Potvrdi narudžbu/ });
    await expect(submit).toBeEnabled();
    await page.getByLabel("Telefon").fill("123");
    await submit.click();

    await expect(page.locator("#fullName-error")).toHaveText("Obavezno polje");
    await expect(page.locator("#email-error")).toHaveText("Obavezno polje");
    await expect(page.locator("#phone-error")).toHaveText(
      "Neispravan broj telefona (npr. 062 123 456)",
    );
    await expect(page.locator("#cityId-error")).toHaveText("Odaberite grad");
    await expect(page.locator("#acceptTerms-error")).toHaveText(
      "Za narudžbu morate prihvatiti uslove korištenja",
    );
    await expect(page).toHaveURL(/\/narudzba$/);
  });

  test("places an order to Kakanj with free shipping", async ({ page }) => {
    await seedCart(page, [{ variantId: variant.id, quantity: 1 }]);
    await page.goto("/korpa");
    await expect(page.getByTestId("cart-total")).toHaveText(formatKM(variant.price));
    await page.getByRole("link", { name: "Nastavi na narudžbu" }).click();
    await expect(page).toHaveURL(/\/narudzba$/);

    await page.getByLabel("Ime i prezime").fill("Amra Test");
    await page.getByLabel("E-mail").fill("e2e@example.com");
    await page.getByLabel("Telefon").fill("062 555 123");
    await page.getByLabel("Ulica i broj").fill("Demo ulica 5");
    const city = page.getByRole("combobox", { name: "Grad" });
    await city.fill("kakanj");
    await page.getByRole("option", { name: /Kakanj/ }).click();
    await expect(city).toHaveValue("Kakanj (72240)");

    // Summary is re-priced for the Kakanj zone (collapsed on mobile).
    const toggle = page.getByRole("button", { name: /Prikaži pregled narudžbe/ });
    if (await toggle.isVisible()) await toggle.click();
    // Scoped: the previous route (/korpa) may stay mounted but hidden.
    const summary = page.getByRole("region", { name: "Vaša narudžba" });
    await expect(summary.getByTestId("shipping-fee")).toHaveText("Besplatna");
    await expect(summary.getByTestId("cart-total")).toHaveText(formatKM(variant.price));

    await page.getByRole("checkbox", { name: /Prihvatam/ }).check();
    await page.getByRole("button", { name: /Potvrdi narudžbu/ }).click();

    await expect(page).toHaveURL(/\/narudzba\/potvrda\/MS-\d{6,}$/);
    await expect(page.getByRole("heading", { level: 1, name: "Hvala na narudžbi!" })).toBeVisible();
    const number = page.url().split("/").pop()!;
    await expect(page.getByTestId("order-number")).toHaveText(number);
    await expect(page.getByTestId("confirmation-shipping")).toContainText("0,00 KM");
    await expect(page.getByTestId("confirmation-total")).toHaveText(formatKM(variant.price));
    await expect(page.getByText("Plaćate pouzećem kuriru", { exact: true })).toBeVisible();
    expect(await page.evaluate((key) => localStorage.getItem(key), CART_KEY)).toBe("[]");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("confirmation without the cookie reveals no order details", async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("/narudzba/potvrda/MS-000001");
    await expect(page.getByRole("heading", { level: 1, name: "Hvala na narudžbi!" })).toBeVisible();
    await expect(page.getByText("Vaša narudžba je primljena.")).toBeVisible();
    await expect(page.getByTestId("order-number")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Adresa za dostavu" })).toHaveCount(0);
    await context.close();
  });
});
