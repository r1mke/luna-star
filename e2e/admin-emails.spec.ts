import { expect, test } from "@playwright/test";

import { createOrder, createProduct, expectNoSidewaysScroll } from "./helpers/admin-sales";
import { loginAsAdmin, randomIpHeaders, withDb } from "./helpers/auth";

/** Admin → E-mail obavijesti, and the log of sent e-mails on the order. */
test.use({ extraHTTPHeaders: randomIpHeaders() });

// Each viewport edits its own template, so parallel projects never collide.
const TEMPLATES: Record<string, { key: string; name: string }> = {
  mobile: { key: "order.cancelled", name: "Narudžba otkazana" },
  tablet: { key: "exchange.expired", name: "Zamjena istekla" },
  desktop: { key: "exchange.refunded", name: "Povrat novca isplaćen" },
};

test("owner edits, previews and resets an e-mail", async ({ page }, info) => {
  const { key, name } = TEMPLATES[info.project.name]!;
  await loginAsAdmin(page, "OWNER");
  await page.goto("/admin/emailovi");
  await expectNoSidewaysScroll(page);
  await page.getByRole("link", { name, exact: true }).click();
  await page.waitForURL(`/admin/emailovi/${key}`);
  await expectNoSidewaysScroll(page);

  const body = page.getByLabel("Poruka");
  const original = await body.inputValue();
  const preview = page.frameLocator('iframe[title="Pregled e-maila"]');
  await expect(preview.getByText("Poštovani/a Amra Primjer,")).toBeVisible();

  // Same rule as on the server: only placeholders this e-mail knows.
  await body.fill("Zdravo {{nepoznato}}");
  await page.getByRole("button", { name: "Spremi" }).click();
  await expect(page.getByText("Ova obavijest ne poznaje oznaku: {{nepoznato}}")).toBeVisible();

  await body.fill("Zdravo {{customerName}} <b>test</b>");
  await expect(preview.getByText("Zdravo Amra Primjer <b>test</b>")).toBeVisible();
  await page.getByRole("button", { name: "Spremi" }).click();
  const reset = page.getByRole("button", { name: "Vrati početni tekst" });
  await expect(reset).toBeEnabled();
  await page.reload();
  await expect(body).toHaveValue("Zdravo {{customerName}} <b>test</b>");

  await reset.click();
  await expect(body).toHaveValue(original);
  await expect(reset).toBeDisabled();
});

test("security e-mails cannot be switched off; staff cannot open the page", async ({ page }) => {
  await loginAsAdmin(page, "OWNER");
  await page.goto("/admin/emailovi/account.password-reset");
  await expect(page.getByText("Ova obavijest se ne može isključiti")).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveCount(0);

  await page.context().clearCookies();
  await loginAsAdmin(page, "STAFF");
  for (const path of ["/admin/emailovi", "/admin/emailovi/order.created"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin$/);
  }
});

test("a status change is recorded in the order's e-mail log once", async ({ page }) => {
  const order = await createOrder(await createProduct(3, 0), { quantity: 1 });
  await loginAsAdmin(page);
  await page.goto(`/admin/narudzbe/${order.id}`);
  await page.getByRole("button", { name: "Potvrdi (kupac pozvan)" }).click();
  await expect(page.getByRole("status")).toHaveText("Novi status: Potvrđena.");
  const logged = () =>
    withDb(async (db) => {
      const sql = `SELECT "templateKey" FROM "EmailLog" WHERE "orderId" = $1`;
      return (await db.query<{ templateKey: string }>(sql, [order.id])).rows.map(
        (r) => r.templateKey,
      );
    });
  await expect.poll(logged).toEqual(["order.confirmed"]);
  await page.reload();
  const log = page.getByRole("region", { name: "Poslani e-mailovi" });
  await expect(log.getByText(`Narudžba ${order.number} je potvrđena`)).toBeVisible();
});
