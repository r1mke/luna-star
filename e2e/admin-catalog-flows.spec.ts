/**
 * Catalog admin → shop: a change must be visible to customers immediately.
 * All records are uniquely named and removed through the admin at the end.
 * Photo tests need local storage (LOCAL_UPLOADS=true on the server).
 */
import { expect, test } from "@playwright/test";

import { loginAsAdmin, randomIpHeaders, withDb } from "./helpers/auth";
import {
  acceptDialogs,
  createProductInDb,
  deleteProduct,
  expectNotice,
  noHorizontalOverflow,
  pngFile,
  removeLeftovers,
  rowWith,
  uniqueName,
} from "./helpers/catalog";

test.use({ extraHTTPHeaders: randomIpHeaders() });

test.beforeEach(async ({ page }) => {
  test.slow();
  await acceptDialogs(page);
  await loginAsAdmin(page);
});
test.afterEach(removeLeftovers);

test("create a product with a photo, publish it and change its price", async ({
  page,
  browser,
}) => {
  const name = uniqueName("E2E torba");
  await page.goto("/admin/proizvodi/novi");
  await page.getByLabel("Naziv").fill(name);
  await page.getByLabel("Kategorija").selectOption({ label: "Torbe" });
  // The category proposes its size system.
  await expect(page.getByLabel("Tip veličina")).toHaveValue(/.+/);
  await page.getByRole("textbox", { name: "Cijena (KM)" }).fill("abc");
  await page.getByRole("button", { name: "Sačuvaj i dodaj boje" }).click();
  await expect(page.getByText("Unesite iznos u KM, npr. 39,90")).toBeVisible();
  await page.getByRole("textbox", { name: "Cijena (KM)" }).fill("61,50");
  await expect(page.getByTestId("google-preview")).toContainText(name);
  await page.getByRole("button", { name: "Sačuvaj i dodaj boje" }).click();
  await page.waitForURL(/\/admin\/proizvodi\/(?!novi)[\w-]+$/);
  const id = page.url().split("/").pop()!;
  const status = page.getByTestId("product-status");
  await expect(status).toHaveText("Nacrt");

  // Without colours it can't be published.
  await page.getByRole("button", { name: "Objavi" }).click();
  await expectNotice(page, "dodajte bar jednu boju");

  await page.getByLabel("Nova boja").selectOption({ label: "Crna" });
  await page.getByRole("button", { name: "Dodaj boju" }).click();
  const stock = page.getByLabel("Zaliha Crna UNI");
  await stock.fill("2");
  await page.getByRole("button", { name: "Sačuvaj zalihu" }).click();
  await expectNotice(page, "Zaliha je sačuvana.");
  await expect(stock).toHaveValue("2");

  // A file that only pretends to be an image is refused.
  const upload = page.getByLabel("Dodaj fotografije: Crna");
  await upload.setInputFiles({
    name: "lazna.png",
    mimeType: "image/png",
    buffer: Buffer.from("<script>alert(1)</script>"),
  });
  await expectNotice(page, "lazna.png");
  await upload.setInputFiles(pngFile());
  await expectNotice(page, "Fotografija je dodana.");
  await page.getByLabel("Opis fotografije 1").fill("Crna torba naprijed");
  await page.getByRole("button", { name: "Sačuvaj opis fotografije 1" }).click();
  await expectNotice(page, "Opis fotografije je sačuvan.");
  await noHorizontalOverflow(page);

  await page.getByRole("button", { name: "Objavi" }).click();
  await expect(status).toHaveText("Objavljen");
  const shopUrl = await page.getByRole("link", { name: "Otvori u shopu" }).getAttribute("href");

  // A customer (no session) sees it, with the photo.
  const customer = await browser.newContext();
  const shop = await customer.newPage();
  await shop.goto(shopUrl!);
  await expect(shop.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(shop.getByText("61,50 KM").first()).toBeVisible();
  const photo = shop.getByAltText("Crna torba naprijed").first();
  await expect(photo).toBeVisible();
  await expect
    .poll(() => photo.evaluate((img) => (img as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);

  // A price edit is visible on the next request.
  await page.getByRole("textbox", { name: "Cijena (KM)" }).fill("58");
  await page.getByRole("button", { name: "Sačuvaj podatke" }).click();
  await expectNotice(page, "Izmjene su sačuvane.");
  await shop.reload();
  await expect(shop.getByText("58,00 KM").first()).toBeVisible();

  await page.getByRole("button", { name: "Arhiviraj" }).click();
  await expect(status).toHaveText("Arhiviran");
  await shop.reload();
  await expect(shop.getByRole("heading", { name: "Proizvod nije pronađen" })).toBeVisible();
  await customer.close();
  await deleteProduct(page, id);
});

test("a banned word blocks publishing", async ({ page }) => {
  const word = `brend${Date.now().toString(36)}`;
  await page.goto("/admin/zabranjene-rijeci");
  await page.getByLabel("Riječ ili izraz").fill(word.toUpperCase());
  await page.getByRole("button", { name: "Dodaj", exact: true }).click();
  await expect(page.getByLabel(`Riječ ${word}`, { exact: true })).toHaveValue(word);

  const product = await createProductInDb(uniqueName("E2E brend"), 4000);
  await page.goto(`/admin/proizvodi/${product.id}`);
  await page.getByLabel("Naziv").fill(`Torba ${word}`);
  await expect(page.getByText("Zabranjene riječi:")).toBeVisible();
  await page.getByRole("button", { name: "Sačuvaj podatke" }).click();
  await expectNotice(page, "ne smije sadržavati zabranjene riječi");

  await page.getByRole("button", { name: "Vrati u nacrt" }).click();
  await expect(page.getByTestId("product-status")).toHaveText("Nacrt");
  await page.getByRole("button", { name: "Sačuvaj podatke" }).click();
  await expectNotice(page, "Izmjene su sačuvane.");
  await page.getByRole("button", { name: "Objavi" }).click();
  await expectNotice(page, "ne smije sadržavati zabranjene riječi");
  await expect(page.getByTestId("product-status")).toHaveText("Nacrt");

  await deleteProduct(page, product.id);
  await page.goto("/admin/zabranjene-rijeci");
  await page.getByRole("button", { name: `Obriši riječ ${word}` }).click();
  await expect(page.getByLabel(`Riječ ${word}`, { exact: true })).toHaveCount(0);
});

test("a discount changes the shop price as soon as it is saved", async ({ page }) => {
  const product = await createProductInDb(uniqueName("E2E popust"), 5000);
  const label = uniqueName("E2E akcija");
  await page.goto(`/proizvod/${product.slug}`);
  await expect(page.getByText("50,00 KM").first()).toBeVisible();

  await page.goto("/admin/snizenja/novo");
  await page.getByLabel("Oznaka").fill(label);
  await page.getByLabel("Popust (%)").fill("30");
  await page.getByLabel("Obuhvat").selectOption({ label: "Odabrani proizvodi" });
  await page.getByLabel("Dodaj proizvode").fill(product.name);
  await page.getByRole("button", { name: `Dodaj ${product.name}` }).click();
  await page.getByRole("button", { name: "Prikaži nove cijene" }).click();
  await expect(page.getByTestId("discount-preview")).toContainText("35,00 KM");
  await noHorizontalOverflow(page);
  await page.getByRole("button", { name: "Sačuvaj sniženje" }).click();
  await page.waitForURL(/\/admin\/snizenja$/);
  await expect(rowWith(page, label)).toContainText("Aktivno");

  await page.goto(`/proizvod/${product.slug}`);
  await expect(page.getByText("35,00 KM").first()).toBeVisible();

  await page.goto("/admin/snizenja");
  await page.getByRole("button", { name: `Isključi ${label}` }).click();
  await expect(rowWith(page, label)).toContainText("Isključeno");
  await page.goto(`/proizvod/${product.slug}`);
  await expect(page.getByText("50,00 KM").first()).toBeVisible();
  await expect(page.getByText("35,00 KM")).toHaveCount(0);

  await page.goto("/admin/snizenja");
  await page.getByRole("button", { name: `Obriši ${label}` }).click();
  await expect(rowWith(page, label)).toHaveCount(0);
  await deleteProduct(page, product.id);
});

test("a bundle must be cheaper than its products and appears in the shop", async ({ page }) => {
  const a = await createProductInDb(uniqueName("E2E komplet A"), 4000);
  const b = await createProductInDb(uniqueName("E2E komplet B"), 3000);
  const name = uniqueName("E2E komplet");
  await page.goto("/admin/kompleti/novi");
  await page.getByLabel("Naziv").fill(name);
  for (const product of [a, b]) {
    await page.getByLabel("Dodaj proizvode").fill(product.name);
    await page.getByRole("button", { name: `Dodaj ${product.name}` }).click();
  }
  const saving = page.getByTestId("bundle-saving");
  await expect(saving).toContainText("70,00 KM");
  await page.getByLabel("Cijena kompleta (KM)").fill("70");
  await expect(saving).toContainText("mora biti niža");
  await page.getByRole("button", { name: "Sačuvaj komplet" }).click();
  await expectNotice(page, "mora biti niža od zbira");
  await page.getByLabel("Cijena kompleta (KM)").fill("60");
  await expect(saving).toContainText("Kupac štedi 10,00 KM");
  await page.getByRole("button", { name: "Sačuvaj komplet" }).click();
  await page.waitForURL(/\/admin\/kompleti$/);
  await expect(rowWith(page, name)).toContainText("Aktivno");

  await page.goto(`/proizvod/${a.slug}`);
  await expect(page.getByText(/Cijena kompleta: 60,00 KM/)).toBeVisible();

  // Products of a bundle can't be deleted before the bundle.
  await page.goto(`/admin/proizvodi/${a.id}`);
  await page.getByRole("button", { name: "Obriši", exact: true }).click();
  await expectNotice(page, "dio kompleta");
  await page.goto("/admin/kompleti");
  await page.getByRole("button", { name: `Obriši ${name}` }).click();
  await expect(rowWith(page, name)).toHaveCount(0);
  await deleteProduct(page, a.id);
  await deleteProduct(page, b.id);
});

test("a homepage section can be previewed, shown and hidden", async ({ page, browser }) => {
  const title = uniqueName("E2E baner");
  const customer = await browser.newContext();
  const shop = await customer.newPage();
  const onShop = shop.getByRole("heading", { name: title });

  await page.goto("/admin/pocetna/nova?tip=PROMO_BANNER");
  await page.getByLabel("Naslov sekcije").fill(title);
  await page.getByRole("textbox", { name: /^Tekst( \*)?$/ }).fill("Tekst banera");
  await page.getByLabel("Tekst dugmeta").fill("Pogledaj");
  await page.getByLabel("Link dugmeta").fill("javascript:alert(1)");
  await page.getByRole("button", { name: "Sačuvaj sekciju" }).click();
  await expect(page.getByText("Link mora početi sa / ili https://")).toBeVisible();
  await page.getByLabel("Link dugmeta").fill("/akcija");

  // Unsaved: only the admin sees it.
  await page.getByRole("button", { name: "Pregled kao kupac" }).click();
  const preview = page.getByTestId("homepage-preview");
  await expect(preview.getByRole("heading", { name: title })).toBeVisible();
  await noHorizontalOverflow(page);
  await shop.goto("/");
  await expect(shop.getByTestId("product-grid").first()).toBeVisible();
  await expect(onShop).toHaveCount(0);

  await page.getByRole("button", { name: "Sačuvaj sekciju" }).click();
  await page.waitForURL(/\/admin\/pocetna$/);
  await expect(rowWith(page, title)).toContainText("Prikazuje se");
  await shop.goto("/");
  await expect(onShop).toBeVisible();

  await page.getByRole("button", { name: `Isključi ${title}` }).click();
  await expect(rowWith(page, title)).toContainText("Isključeno");
  await shop.goto("/");
  await expect(shop.getByTestId("product-grid").first()).toBeVisible();
  await expect(onShop).toHaveCount(0);

  // The admin preview can include switched-off sections.
  await page.goto("/admin/pocetna/pregled");
  await expect(preview).toBeVisible();
  await expect(preview.getByRole("heading", { name: title })).toHaveCount(0);
  await page.getByRole("link", { name: "Prikaži i isključene sekcije" }).click();
  await expect(preview.getByRole("heading", { name: title })).toBeVisible();

  await page.goto("/admin/pocetna");
  await page.getByRole("button", { name: `Obriši ${title}` }).click();
  await expect(rowWith(page, title)).toHaveCount(0);
  await customer.close();
});

test("categories, sizes and colours in use are protected", async ({ page }) => {
  // Its own product: the seed leaves "Torbe" empty, and an empty category can be deleted.
  const product = await createProductInDb(uniqueName("E2E torba"), 3000);
  await page.goto("/admin/kategorije");
  await page.getByRole("button", { name: "Obriši Torbe" }).click();
  await expectNotice(page, "Kategorija ima proizvode");
  await deleteProduct(page, product.id);

  const name = uniqueName("E2E kategorija");
  await page.goto("/admin/kategorije/nova");
  await page.getByLabel("Naziv").fill(name);
  // Hidden, so the shop navigation of parallel tests does not change.
  await page.getByLabel("Vidljiva u shopu").uncheck();
  await page.getByRole("button", { name: "Sačuvaj", exact: true }).click();
  await page.waitForURL(/\/admin\/kategorije$/);
  await expect(rowWith(page, name)).toContainText("Skrivena");
  await page.getByRole("button", { name: `Obriši ${name}` }).click();
  await expect(rowWith(page, name)).toHaveCount(0);

  await page.goto("/admin/kategorije/boje");
  await page.getByRole("button", { name: "Obriši boju Crna" }).click();
  await expectNotice(page, "ne može se obrisati");
  const color = uniqueName("E2E boja");
  await page.getByLabel("Naziv nove boje").fill(color);
  await page.getByRole("button", { name: "Dodaj boju" }).click();
  await expect(page.getByLabel(`Naziv boje: ${color}`)).toBeVisible();
  await page.getByRole("button", { name: `Obriši boju ${color}` }).click();
  await expect(page.getByLabel(`Naziv boje: ${color}`)).toHaveCount(0);

  const system = uniqueName("E2E tip");
  await page.goto("/admin/kategorije/velicine");
  await page.getByLabel("Naziv novog tipa").fill(system);
  await page.getByRole("button", { name: "Dodaj tip" }).click();
  await page.getByLabel(`Nova veličina za ${system}`).fill("X1");
  await page
    .getByRole("region", { name: system })
    .getByRole("button", { name: "Dodaj veličinu" })
    .click();
  await expect(
    page.getByRole("region", { name: system }).getByLabel("Veličina X1", { exact: true }),
  ).toHaveValue("X1");
  await page.getByRole("button", { name: `Obriši tip ${system}` }).click();
  await expect(page.getByRole("region", { name: system })).toHaveCount(0);
  const left = await withDb((db) =>
    db.query(`SELECT 1 FROM "SizeSystem" WHERE name = $1`, [system]),
  );
  expect(left.rowCount).toBe(0);
});
