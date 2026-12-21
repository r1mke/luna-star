import { expect, test, type Page } from "@playwright/test";

import {
  createOrder,
  createProduct,
  createRequest,
  expectNoSidewaysScroll,
  orderStatusOf,
  stockOf,
} from "./helpers/admin-sales";
import { loginAsAdmin, randomIpHeaders, withDb } from "./helpers/auth";

/** Orders, returns and exchanges handled by staff. Every test uses its own product and order. */
test.use({ extraHTTPHeaders: randomIpHeaders() });

const panel = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const statusMessage = (page: Page) => page.getByRole("status");

test.describe("admin orders", () => {
  test("confirm → pack → ship → deliver → return, with correct stock", async ({ page }) => {
    // 5 pieces left after the customer ordered 2.
    const product = await createProduct(5, 0);
    const order = await createOrder(product, { quantity: 2 });
    await loginAsAdmin(page);

    await page.goto(`/admin/narudzbe?q=${order.number}`);
    await page.getByRole("link", { name: order.number }).click();
    await page.waitForURL(`/admin/narudzbe/${order.id}`);
    await expect(
      page.getByRole("heading", { level: 1, name: `Narudžba ${order.number}` }),
    ).toBeVisible();
    await expect(page.getByText("Zvati poslije 17 h")).toBeVisible();

    const next = panel(page, "Sljedeći korak");
    await next.getByRole("button", { name: "Potvrdi (kupac pozvan)" }).click();
    await expect(statusMessage(page)).toHaveText("Novi status: Potvrđena.");
    await next.getByRole("button", { name: "Označi kao spakovanu" }).click();
    await expect(statusMessage(page)).toHaveText("Novi status: Spakovana.");

    // Shipping needs a tracking number; the message comes from the shared schema.
    await next.getByRole("button", { name: "Označi kao poslanu" }).click();
    await expect(next.getByText("Obavezno polje")).toBeVisible();
    expect(await orderStatusOf(order.id)).toBe("PACKED");
    await next.getByLabel("Broj pošiljke").fill("EE-4711");
    await next.getByRole("button", { name: "Označi kao poslanu" }).click();
    await expect(statusMessage(page)).toHaveText("Novi status: Poslana.");
    await next.getByRole("button", { name: "Označi kao isporučenu" }).click();
    await expect(statusMessage(page)).toHaveText("Novi status: Isporučena.");
    expect(await stockOf(product.variantS)).toBe(5);

    await page.getByRole("button", { name: "Označi pouzeće kao naplaćeno" }).click();
    await expect(page.getByRole("button", { name: "Poništi oznaku naplate" })).toBeVisible();

    const returns = panel(page, "Evidentiraj povrat");
    await returns.getByRole("button", { name: "Evidentiraj povrat" }).click();
    await expect(returns.getByText("Unesite količinu za barem jedan artikal")).toBeVisible();
    await returns.getByRole("spinbutton").fill("1");
    await expect(returns.getByText("Iznos za povrat kupcu")).toContainText("25,00 KM");
    await returns.getByRole("button", { name: "Evidentiraj povrat" }).click();
    await expect(returns.getByRole("status")).toContainText("Iznos za povrat kupcu: 25,00 KM");
    expect(await orderStatusOf(order.id)).toBe("PARTIALLY_RETURNED");
    expect(await stockOf(product.variantS)).toBe(6);

    // The second piece is damaged: written off, with shipping refunded.
    await returns.getByRole("spinbutton").fill("1");
    await returns.getByRole("combobox", { name: /Stanje robe/ }).selectOption("WRITE_OFF");
    await returns.getByRole("checkbox").check();
    await returns.getByRole("button", { name: "Evidentiraj povrat" }).click();
    await expect(returns.getByRole("status")).toContainText("35,00 KM");
    expect(await orderStatusOf(order.id)).toBe("RETURNED");
    expect(await stockOf(product.variantS)).toBe(6);

    const history = panel(page, "Historija");
    for (const label of ["Potvrđena", "Spakovana", "Poslana", "Isporučena", "Vraćena"]) {
      await expect(history.getByText(label, { exact: true })).toBeVisible();
    }
    await expectNoSidewaysScroll(page);
  });

  test("cancelling needs a reason and returns the pieces", async ({ page }) => {
    const product = await createProduct(1, 0);
    const order = await createOrder(product, { quantity: 2 });
    await loginAsAdmin(page);
    await page.goto(`/admin/narudzbe/${order.id}`);
    const next = panel(page, "Sljedeći korak");
    await next.getByText("Otkaži narudžbu").click();
    await next.getByRole("button", { name: "Potvrdi otkazivanje" }).click();
    await expect(next.getByText("Obavezno polje")).toBeVisible();
    await next.getByLabel("Razlog otkazivanja").fill("Kupac odustao");
    await next.getByRole("button", { name: "Potvrdi otkazivanje" }).click();
    await expect(statusMessage(page)).toHaveText("Novi status: Otkazana.");
    expect(await stockOf(product.variantS)).toBe(3);
  });

  test("a change based on an outdated page is refused", async ({ page }) => {
    const product = await createProduct(1, 0);
    const order = await createOrder(product);
    await loginAsAdmin(page);
    await page.goto(`/admin/narudzbe/${order.id}`);
    const confirm = page.getByRole("button", { name: "Potvrdi (kupac pozvan)" });
    await expect(confirm).toBeVisible();
    await withDb((db) =>
      db.query(`UPDATE "Order" SET status = 'CANCELLED' WHERE id = $1`, [order.id]),
    );
    await confirm.click();
    await expect(page.getByText("Neko je u međuvremenu promijenio ovaj zapis")).toBeVisible();
    // The page refreshed itself and offers nothing for a cancelled order.
    await expect(confirm).toBeHidden();
    expect(await stockOf(product.variantS)).toBe(1);
  });

  test("a staff member who lost the role cannot act from an open page", async ({ page }) => {
    const product = await createProduct(1, 0);
    const order = await createOrder(product);
    const staffId = await loginAsAdmin(page);
    await page.goto(`/admin/narudzbe/${order.id}`);
    const confirm = page.getByRole("button", { name: "Potvrdi (kupac pozvan)" });
    await expect(confirm).toBeVisible();
    await withDb((db) => db.query(`UPDATE "User" SET role = 'CUSTOMER' WHERE id = $1`, [staffId]));
    await confirm.click();
    await page.waitForURL(/\/admin\/prijava/);
    expect(await orderStatusOf(order.id)).toBe("NEW");
  });

  test("filters live in the URL and survive a reload", async ({ page }) => {
    const order = await createOrder(await createProduct(1, 0));
    await loginAsAdmin(page);
    await page.goto("/admin/narudzbe");
    await page.getByLabel("Pretraga").fill(order.email);
    await page.getByLabel("Status").selectOption("NEW");
    await page.getByRole("button", { name: "Prikaži" }).click();
    await page.waitForURL(/status=NEW/);
    await expect(page.getByRole("link", { name: order.number })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Pretraga")).toHaveValue(order.email);
    await expect(page.getByLabel("Status")).toHaveValue("NEW");

    await page.getByLabel("Status").selectOption("SHIPPED");
    await page.getByRole("button", { name: "Prikaži" }).click();
    await page.waitForURL(/status=SHIPPED/);
    await expect(page.getByText("Nema narudžbi.")).toBeVisible();
    // Typed without diacritics.
    await page.goto(`/admin/narudzbe?q=${encodeURIComponent("sejla causevic")}`);
    await expect(page.getByText("Šejla Čaušević").first()).toBeVisible();
    await expectNoSidewaysScroll(page);
  });

  test("delivery note prints without the admin frame", async ({ page }) => {
    const order = await createOrder(await createProduct(1, 0));
    await loginAsAdmin(page);
    await page.goto(`/admin/narudzbe/${order.id}/otpremnica`);
    await expect(page.getByRole("heading", { level: 1, name: "Otpremnica" })).toBeVisible();
    await expect(page.getByText("60,00 KM")).toBeVisible();
    await expectNoSidewaysScroll(page);
    await page.emulateMedia({ media: "print" });
    await expect(page.getByRole("button", { name: "Štampaj" })).toBeHidden();
    await expect(page.getByText("Mavi Star admin").first()).toBeHidden();
    await expect(page.getByRole("heading", { level: 1, name: "Otpremnica" })).toBeVisible();
  });
});

test.describe("admin exchanges", () => {
  test("approve an exchange and process it to the end", async ({ page }) => {
    const product = await createProduct(0, 1);
    const order = await createOrder(product, { status: "DELIVERED" });
    const requestId = await createRequest(order, product, "EXCHANGE");
    await loginAsAdmin(page);

    await page.goto(`/admin/zamjene?status=PENDING&q=${order.number}`);
    await page.getByRole("link", { name: `Zamjena · ${order.number}` }).click();
    await page.waitForURL(`/admin/zamjene/${requestId}`);
    await expect(page.getByText("Treba mi veća")).toBeVisible();
    await expect(page.getByText("Na stanju: 1", { exact: true })).toBeVisible();

    // A rejection without a message is stopped.
    await page.getByRole("button", { name: "Odbij" }).click();
    await expect(page.getByText("Obavezno polje")).toBeVisible();

    await page.getByRole("button", { name: "Odobri" }).click();
    await expect(statusMessage(page)).toHaveText("Zahtjev je odobren.");
    expect(await stockOf(product.variantM)).toBe(0);

    await page.getByRole("button", { name: "Artikal je primljen" }).click();
    await expect(statusMessage(page)).toHaveText("Prijem artikla je evidentiran.");
    expect(await stockOf(product.variantS)).toBe(1);

    await page.getByLabel("Broj nove pošiljke").fill("EE-9");
    await page.getByRole("button", { name: "Nova pošiljka je poslana" }).click();
    await expect(statusMessage(page)).toHaveText("Nova pošiljka je evidentirana.");
    await page.getByRole("button", { name: "Završi zahtjev" }).click();
    await expect(statusMessage(page)).toHaveText("Zahtjev je završen.");
    expect(await orderStatusOf(order.id)).toBe("DELIVERED");
    await expectNoSidewaysScroll(page);
  });

  test("an exchange without stock is not approved until another size is chosen", async ({
    page,
  }) => {
    const product = await createProduct(1, 0);
    const order = await createOrder(product, { status: "DELIVERED" });
    const requestId = await createRequest(order, product, "EXCHANGE");
    await loginAsAdmin(page);
    // Size S now has its own, higher price.
    await withDb((db) =>
      db.query(`UPDATE "Variant" SET "priceOverride" = 3500 WHERE id = $1`, [product.variantS]),
    );
    await page.goto(`/admin/zamjene/${requestId}`);
    await page.getByRole("button", { name: "Odobri" }).click();
    await expect(page.getByText("Nema dovoljno na stanju")).toBeVisible();
    await expect(page.getByText("Razlika u cijeni")).toBeHidden();
    await page.getByLabel(/Šaljemo umjesto/).selectOption(product.variantS);
    await expect(page.getByText("zamjena je skuplja za 5,00 KM")).toBeVisible();
    await page.getByRole("button", { name: "Odobri" }).click();
    await expect(statusMessage(page)).toHaveText("Zahtjev je odobren.");
    expect(await stockOf(product.variantS)).toBe(0);
  });

  test("a return refunds the paid price and updates the order", async ({ page }) => {
    const product = await createProduct(0, 0);
    const order = await createOrder(product, { status: "DELIVERED", quantity: 2 });
    const requestId = await createRequest(order, product, "RETURN");
    await loginAsAdmin(page);
    await page.goto(`/admin/zamjene/${requestId}`);
    await page.getByRole("button", { name: "Odobri" }).click();
    await expect(statusMessage(page)).toHaveText("Zahtjev je odobren.");
    await page.getByRole("button", { name: "Artikal je primljen" }).click();
    await expect(statusMessage(page)).toHaveText("Prijem artikla je evidentiran.");
    await page.getByRole("button", { name: "Novac je vraćen kupcu" }).click();
    await expect(statusMessage(page)).toHaveText("Povrat novca je evidentiran: 25,00 KM.");
    expect(await orderStatusOf(order.id)).toBe("PARTIALLY_RETURNED");
    expect(await stockOf(product.variantS)).toBe(1);
  });
});
