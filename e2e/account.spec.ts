import { createHash, randomBytes, randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import {
  E2E_PASSWORD,
  createVerifiedUser,
  login,
  randomIpHeaders,
  uniqueEmail,
  withDb,
} from "./helpers/auth";

/** Customer portal (/moj-nalog) against the seeded database. */

// Fresh client IP per test, so per-IP rate limits never interfere.
test.use({
  extraHTTPHeaders: async ({}, provide) => {
    await provide(randomIpHeaders());
  },
});

type Item = {
  variantId: string;
  productId: string;
  name: string;
  slug: string;
  color: string;
  size: string;
  sku: string;
  price: number;
  /** Another in-stock variant of the same product. */
  otherId: string;
};

/**
 * An exchangeable product with two in-stock variants. The two pieces this spec
 * orders per run are added first, so repeated runs do not sell out the seed.
 */
async function pickItem(): Promise<Item> {
  return withDb(async (db) => {
    const { rows } = await db.query<Item>(`
      SELECT v.id AS "variantId", p.id AS "productId", p.name, p.slug, c.name AS color,
             s.label AS size, v.sku, COALESCE(v."priceOverride", p."basePrice") AS price,
             (SELECT o.id FROM "Variant" o
              WHERE o."productId" = p.id AND o.id <> v.id AND o.stock >= 4
              ORDER BY o.id LIMIT 1) AS "otherId"
      FROM "Variant" v
      JOIN "Product" p ON p.id = v."productId"
      JOIN "Category" cat ON cat.id = p."categoryId"
      JOIN "Color" c ON c.id = v."colorId"
      JOIN "Size" s ON s.id = v."sizeId"
      WHERE p.status = 'PUBLISHED' AND cat.exchangeable AND v.stock >= 4
        AND EXISTS (SELECT 1 FROM "Variant" o
                    WHERE o."productId" = p.id AND o.id <> v.id AND o.stock >= 4)
      ORDER BY p.slug, v.id LIMIT 1`);
    const item = rows[0];
    if (!item) throw new Error("No suitable product in the database (seed it)");
    await db.query(`UPDATE "Variant" SET stock = stock + 2 WHERE id = $1`, [item.variantId]);
    return item;
  });
}

/** Inserts an order delivered `deliveredDaysAgo` days ago; returns its number. */
async function createDeliveredOrder(userId: string, item: Item, deliveredDaysAgo: number) {
  return withDb(async (db) => {
    const { rows } = await db.query<{ number: string }>(
      `INSERT INTO "Order" (id, number, "userId", status, "fullName", email, phone, street,
         "cityName", "postalCode", zone, subtotal, "shippingFee", total, "internalNote",
         "deliveredAt", "updatedAt")
       VALUES ($1, 'MS-' || lpad(nextval('order_number_seq')::text, 6, '0'), $2, 'DELIVERED',
         'Amra Test', 'e2e@example.com', '+38762888929', 'Branilaca bb', 'Kakanj', '72240',
         'KAKANJ', $3, 0, $3, 'TAJNA interna biljeska',
         now() - make_interval(days => $4), now())
       RETURNING number`,
      [randomUUID(), userId, item.price, deliveredDaysAgo],
    );
    const number = rows[0]!.number;
    await db.query(
      `INSERT INTO "OrderItem" (id, "orderId", "variantId", "productId", "productName",
         "colorName", "sizeLabel", sku, "unitPrice", "finalUnitPrice", quantity)
       SELECT $1, o.id, $2, $3, $4, $5, $6, $7, $8, $8, 1 FROM "Order" o WHERE o.number = $9`,
      [
        randomUUID(),
        item.variantId,
        item.productId,
        item.name,
        item.color,
        item.size,
        item.sku,
        item.price,
        number,
      ],
    );
    return number;
  });
}

/**
 * An unpublished copy of the item in a hidden hygiene category (not visible in
 * the shop, so other specs are unaffected).
 */
async function createHygieneItem(item: Item): Promise<Item> {
  const [categoryId, productId, variantId] = [randomUUID(), randomUUID(), randomUUID()];
  const name = "E2E čarape";
  const sku = `E2E-${variantId.slice(0, 8)}`;
  await withDb(async (db) => {
    await db.query(
      `INSERT INTO "Category" (id, name, slug, "isVisible", exchangeable, "updatedAt")
       VALUES ($1, 'E2E higijena', $2, false, false, now())`,
      [categoryId, `e2e-higijena-${categoryId}`],
    );
    await db.query(
      `INSERT INTO "Product" (id, name, slug, "categoryId", "sizeSystemId", "basePrice", status, "updatedAt")
       SELECT $1, $2, $3, $4, "sizeSystemId", "basePrice", 'DRAFT', now()
       FROM "Product" WHERE id = $5`,
      [productId, name, `e2e-carape-${productId}`, categoryId, item.productId],
    );
    await db.query(
      `INSERT INTO "Variant" (id, "productId", "colorId", "sizeId", sku, stock, "updatedAt")
       SELECT $1, $2, "colorId", "sizeId", $3, 0, now() FROM "Variant" WHERE id = $4`,
      [variantId, productId, sku, item.variantId],
    );
  });
  return { ...item, variantId, productId, name, sku };
}

async function signIn(page: Page, prefix: string, redirect = "/moj-nalog") {
  const email = uniqueEmail(prefix);
  const id = await createVerifiedUser(email, "CUSTOMER");
  await login(page, `/prijava?redirect=${encodeURIComponent(redirect)}`, email);
  await page.waitForURL(redirect);
  return { id, email };
}

/** React keeps previous routes mounted but hidden; look only at the visible page. */
const heading = (page: Page, name: string | RegExp) =>
  page.getByRole("heading", { level: 1, name });

async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, `${page.url()} must not scroll horizontally`).toBeLessThanOrEqual(0);
}

async function fillAddress(page: Page, name: string, street: string) {
  await page.getByLabel("Ime i prezime").fill(name);
  await page.getByLabel("Telefon").fill("062 888 929");
  await page.getByLabel("Ulica i broj").fill(street);
  await page.getByRole("combobox", { name: "Grad" }).fill("kakanj");
  await page.getByRole("option", { name: /Kakanj/ }).click();
}

async function putInCart(page: Page, variantId: string) {
  await page.goto("/dostava-i-placanje");
  await page.evaluate(
    (lines) => localStorage.setItem("mavistar.cart.v1", lines),
    JSON.stringify([{ variantId, quantity: 1 }]),
  );
}

async function submitCheckout(page: Page): Promise<string> {
  await page.getByRole("checkbox", { name: /Prihvatam/ }).check();
  await page.getByRole("button", { name: /Potvrdi narudžbu/ }).click();
  await expect(page).toHaveURL(/\/narudzba\/potvrda\/MS-\d{6,}/);
  return new URL(page.url()).pathname.split("/").pop()!;
}

async function sendExchange(page: Page, item: Item) {
  await page.getByRole("checkbox", { name: new RegExp(item.name) }).check();
  await page.getByLabel("Nova veličina ili boja").selectOption(item.otherId);
  await page.getByLabel("Razlog zahtjeva").selectOption("WRONG_SIZE");
  await page.getByRole("button", { name: "Pošalji zahtjev" }).click();
}

test.describe("customer portal", () => {
  let item: Item;
  test.beforeAll(async () => {
    item = await pickItem();
  });

  test("anonymous visitors are sent to login and back", async ({ page }) => {
    await page.goto("/moj-nalog/narudzbe");
    await expect(page).toHaveURL("/prijava?redirect=%2Fmoj-nalog%2Fnarudzbe");
    await page.goto("/");
    await expect(page.getByRole("banner").getByRole("link", { name: "Moj nalog" })).toHaveAttribute(
      "href",
      "/moj-nalog",
    );
  });

  test("guest order → registration → order in the portal → exchange request", async ({ page }) => {
    test.slow();
    const email = uniqueEmail("portal");

    // 1. Order as a guest.
    await putInCart(page, item.variantId);
    await page.goto("/narudzba");
    await fillAddress(page, "Amra Test", "Branilaca bb");
    await page.getByLabel("E-mail").fill(email);
    const number = await submitCheckout(page);

    // 2. Register with the same e-mail and verify it (own token, stored hashed).
    await page.goto(`/registracija?email=${encodeURIComponent(email)}`);
    await page.getByLabel("Ime i prezime").fill("Amra Test");
    await page.locator("input[name=password]").fill(E2E_PASSWORD);
    await page.locator("input[name=confirmPassword]").fill(E2E_PASSWORD);
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Napravi nalog" }).click();
    await expect(page.getByText("poslali smo vam e-mail za potvrdu")).toBeVisible();
    const token = randomBytes(32).toString("base64url");
    await withDb((db) =>
      db.query(
        `INSERT INTO "AuthToken" (id, "userId", type, "tokenHash", "expiresAt")
         SELECT $1, id, 'EMAIL_VERIFICATION', $2, now() + interval '1 hour'
         FROM "User" WHERE email = $3`,
        [randomUUID(), createHash("sha256").update(token).digest("hex"), email],
      ),
    );
    await page.goto(`/potvrda-emaila?token=${token}`);
    await page.locator("input[name=password]").fill(E2E_PASSWORD);
    await page.getByRole("button", { name: "Potvrdi e-mail" }).click();
    await expect(page.getByText("E-mail adresa je potvrđena.")).toBeVisible();

    // 3. The guest order is in the portal; no exchange before delivery.
    await login(page, "/prijava?redirect=%2Fmoj-nalog", email);
    await page.waitForURL("/moj-nalog");
    await page.getByRole("link", { name: new RegExp(number) }).click();
    await expect(heading(page, `Narudžba ${number}`)).toBeVisible();
    await expect(page.getByTestId("status").filter({ visible: true })).toHaveText("Nova");
    await expect(page.getByRole("link", { name: "Zatraži zamjenu ili povrat" })).toHaveCount(0);

    // 4. Delivered (as the admin would): the request can be sent.
    await withDb((db) =>
      db.query(
        `UPDATE "Order" SET status = 'DELIVERED', "deliveredAt" = now() - interval '1 day'
         WHERE number = $1`,
        [number],
      ),
    );
    const stock = () =>
      withDb(async (db) => {
        const { rows } = await db.query<{ stock: number }>(
          `SELECT stock FROM "Variant" WHERE id = $1`,
          [item.otherId],
        );
        return rows[0]!.stock;
      });
    const stockBefore = await stock();
    await page.reload();
    await expectNoOverflow(page);
    await page.getByRole("link", { name: "Zatraži zamjenu ili povrat" }).click();
    await expect(heading(page, "Zamjena ili povrat")).toBeVisible();

    // Client-side validation with the shared schema.
    await page.getByRole("button", { name: "Pošalji zahtjev" }).click();
    await expect(page.getByText("Odaberite barem jedan artikal")).toBeVisible();
    await page.getByRole("checkbox", { name: new RegExp(item.name) }).check();
    await page.getByRole("button", { name: "Pošalji zahtjev" }).click();
    await expect(page.getByText("Odaberite novu veličinu ili boju")).toBeVisible();
    await expectNoOverflow(page);

    await sendExchange(page, item);
    await expect(page).toHaveURL(/\/moj-nalog\/zahtjevi\/[^/]+\?novo=1$/);
    await expect(heading(page, "Zamjena")).toBeVisible();
    await expect(page.getByText("Zahtjev je poslan.")).toBeVisible();
    await expect(page.getByTestId("status").filter({ visible: true })).toHaveText("Na čekanju");
    await expect(page.getByText("Pogrešna veličina").filter({ visible: true })).toBeVisible();
    await expectNoOverflow(page);
    // Only the admin's approval reserves stock.
    expect(await stock()).toBe(stockBefore);

    // 5. The only piece is taken: no second request.
    await page.goto(`/moj-nalog/narudzbe/${number}`);
    await expect(page.getByRole("link", { name: /^Zahtjev od/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "Zatraži zamjenu ili povrat" })).toHaveCount(0);
    await page.goto(`/moj-nalog/narudzbe/${number}/zahtjev`);
    await expect(page.getByText("zahtjev je već poslan")).toBeVisible();

    // 6. The admin's decision is shown, internal notes are not.
    await withDb((db) =>
      db.query(
        `UPDATE "ExchangeRequest" SET status = 'REJECTED', "decisionMessage" = 'Artikal je nošen.',
           "internalNote" = 'TAJNA interna biljeska'
         WHERE "orderId" = (SELECT id FROM "Order" WHERE number = $1)`,
        [number],
      ),
    );
    await page.goto("/moj-nalog/zahtjevi");
    await page.getByTestId("request-list").getByRole("link").click();
    await expect(page.getByText("Artikal je nošen.")).toBeVisible();
    expect(await page.content()).not.toContain("TAJNA");
  });

  test("a request after 14 days is rejected by the server", async ({ page }) => {
    const user = await signIn(page, "rok");
    const number = await createDeliveredOrder(user.id, item, 13);
    await page.goto(`/moj-nalog/narudzbe/${number}/zahtjev`);
    await expect(heading(page, "Zamjena ili povrat")).toBeVisible();

    // The window closes while the form is open.
    await withDb((db) =>
      db.query(
        `UPDATE "Order" SET "deliveredAt" = now() - interval '14 days 1 minute' WHERE number = $1`,
        [number],
      ),
    );
    await sendExchange(page, item);
    await expect(page.getByText("Rok za zamjenu ili povrat je istekao.").first()).toBeVisible();
    const { rows } = await withDb((db) =>
      db.query(`SELECT id FROM "ExchangeRequest" WHERE "userId" = $1`, [user.id]),
    );
    expect(rows).toHaveLength(0);

    await page.goto(`/moj-nalog/narudzbe/${number}`);
    await expect(page.getByText(/Rok za zamjenu ili povrat istekao je/)).toBeVisible();
    await expect(page.getByRole("link", { name: "Zatraži zamjenu ili povrat" })).toHaveCount(0);
  });

  test("a hygiene item can be reported only as damaged or wrongly sent", async ({ page }) => {
    const hygiene = await createHygieneItem(item);
    const user = await signIn(page, "higijena");
    const number = await createDeliveredOrder(user.id, hygiene, 1);
    await page.goto(`/moj-nalog/narudzbe/${number}/zahtjev`);
    await page.getByRole("radio", { name: /Povrat/ }).check();

    // Reason chosen first, then the item: the form explains and sends nothing.
    const reason = page.getByLabel("Razlog zahtjeva");
    await reason.selectOption("WRONG_SIZE");
    await page.getByRole("checkbox", { name: /E2E čarape/ }).check();
    await expect(reason.locator("option[value=NOT_SUITABLE]")).toBeDisabled();
    await expect(reason.locator("option[value=WRONG_ITEM]")).toBeEnabled();
    await page.getByRole("button", { name: "Pošalji zahtjev" }).click();
    await expect(page.getByText("možete prijaviti samo ako su oštećeni")).toBeVisible();
    await expectNoOverflow(page);

    await reason.selectOption("DAMAGED");
    await page.getByRole("button", { name: "Pošalji zahtjev" }).click();
    await expect(page).toHaveURL(/\/moj-nalog\/zahtjevi\/[^/]+\?novo=1$/);
    await expect(page.getByText("Oštećeno").filter({ visible: true })).toBeVisible();
  });

  test("another customer's order is not found", async ({ page }) => {
    const ownerId = await createVerifiedUser(uniqueEmail("vlasnik"), "CUSTOMER");
    const number = await createDeliveredOrder(ownerId, item, 1);
    await signIn(page, "drugi");
    for (const path of [`/moj-nalog/narudzbe/${number}`, `/moj-nalog/narudzbe/${number}/zahtjev`]) {
      await page.goto(path);
      await expect(heading(page, "Nije pronađeno")).toBeVisible();
      expect(await page.content()).not.toContain("Amra Test");
    }
  });

  test("addresses: add, change the default, prefill checkout, delete", async ({ page }) => {
    test.slow();
    const user = await signIn(page, "adrese", "/moj-nalog/adrese");
    const cards = page.getByTestId("address").filter({ visible: true });

    await page.getByRole("link", { name: "Dodaj adresu" }).click();
    await expect(heading(page, "Nova adresa")).toBeVisible();
    await fillAddress(page, "Amra Prva", "Prva ulica 1");
    await page.getByRole("button", { name: "Sačuvaj adresu" }).click();
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText("Glavna");

    await page.getByRole("link", { name: "Dodaj adresu" }).filter({ visible: true }).click();
    await expect(heading(page, "Nova adresa")).toBeVisible();
    await fillAddress(page, "Amra Druga", "Druga ulica 2");
    await page.getByRole("button", { name: "Sačuvaj adresu" }).click();
    await expect(cards).toHaveCount(2);
    await expectNoOverflow(page);

    const second = cards.filter({ hasText: "Druga ulica 2" });
    await second.getByRole("button", { name: "Postavi kao glavnu" }).click();
    await expect(second).toContainText("Glavna");
    await expect(cards.filter({ hasText: "Prva ulica 1" })).not.toContainText("Glavna");

    // Checkout is prefilled and editable; the order lands in the account.
    await putInCart(page, item.variantId);
    await page.goto("/narudzba");
    await expect(page.getByLabel("Ulica i broj")).toHaveValue("Druga ulica 2");
    await expect(page.getByLabel("Ime i prezime")).toHaveValue("Amra Druga");
    await expect(page.getByLabel("E-mail")).toHaveValue(user.email);
    await expect(page.getByRole("combobox", { name: "Grad" })).toHaveValue("Kakanj (72240)");
    await expect(page.getByRole("checkbox", { name: /Napravi nalog/ })).toHaveCount(0);
    await page.getByLabel("Ulica i broj").fill("Treća ulica 3");
    const number = await submitCheckout(page);
    await page.goto(`/moj-nalog/narudzbe/${number}`);
    await expect(page.getByText("Treća ulica 3")).toBeVisible();

    await page.goto("/moj-nalog/adrese");
    await second.getByRole("button", { name: "Obriši" }).click();
    await second.getByRole("button", { name: "Da, obriši" }).click();
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText("Glavna");
  });

  test("wishlist: login first, then save and remove", async ({ page }) => {
    const email = uniqueEmail("zelje");
    await createVerifiedUser(email, "CUSTOMER");
    const product = `/proizvod/${item.slug}`;
    const heart = page
      .getByRole("button", { name: `Lista želja: ${item.name}`, exact: true })
      .filter({ visible: true });

    await page.goto(product);
    await heart.click();
    await page.waitForURL(`/prijava?redirect=${encodeURIComponent(product)}`);
    await page.getByLabel("E-mail").fill(email);
    await page.locator("input[name=password]").fill(E2E_PASSWORD);
    await page.getByRole("button", { name: "Prijavi se" }).click();
    await page.waitForURL(product);

    await expect(heart).toHaveAttribute("aria-pressed", "false");
    const saved = page.waitForResponse((r) => r.request().method() === "POST" && r.ok());
    await heart.click();
    await saved;
    await expect(heart).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(heart).toHaveAttribute("aria-pressed", "true");

    await page.goto("/moj-nalog/lista-zelja");
    const list = page.getByTestId("wishlist");
    await expect(list.getByRole("link", { name: new RegExp(item.name) })).toBeVisible();
    await expectNoOverflow(page);
    await heart.click();
    await expect(page.getByText("Lista želja je prazna.")).toBeVisible();
  });

  test("profile and password change keep this session and end the others", async ({
    page,
    browser,
  }) => {
    test.slow();
    const user = await signIn(page, "podaci", "/moj-nalog/podaci");
    const other = await browser.newContext({ extraHTTPHeaders: randomIpHeaders() });
    const otherPage = await other.newPage();
    await login(otherPage, "/prijava?redirect=%2Fmoj-nalog", user.email);
    await otherPage.waitForURL("/moj-nalog");

    await page.getByLabel("Ime i prezime").fill("Novo Ime");
    await page.getByLabel(/^Telefon/).fill("123");
    await page.getByRole("button", { name: "Sačuvaj podatke" }).click();
    await expect(page.locator("#phone-error")).toContainText("Neispravan broj telefona");
    await page.getByLabel(/^Telefon/).fill("062 111 222");
    await page.getByRole("button", { name: "Sačuvaj podatke" }).click();
    await expect(page.getByText("Podaci su sačuvani.")).toBeVisible();

    const next = "sasvim nova lozinka";
    const change = async (current: string) => {
      await page.getByLabel("Trenutna lozinka").fill(current);
      await page.getByLabel("Nova lozinka", { exact: false }).first().fill(next);
      await page.getByLabel("Ponovite novu lozinku").fill(next);
      await page.getByRole("button", { name: "Promijeni lozinku" }).click();
    };
    await change("pogresna lozinka");
    await expect(page.locator("#currentPassword-error")).toHaveText(
      "Trenutna lozinka nije ispravna",
    );
    await change(E2E_PASSWORD);
    await expect(page.getByText("Lozinka je promijenjena.")).toBeVisible();
    await expectNoOverflow(page);

    await page.goto("/moj-nalog");
    await expect(heading(page, "Zdravo, Novo Ime")).toBeVisible();
    await otherPage.goto("/moj-nalog");
    await expect(otherPage).toHaveURL("/prijava?redirect=%2Fmoj-nalog");
    await login(otherPage, "/prijava?redirect=%2Fmoj-nalog", user.email, next);
    await otherPage.waitForURL("/moj-nalog");
    await other.close();
  });
});
