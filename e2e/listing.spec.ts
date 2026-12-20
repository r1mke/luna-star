import { expect, test, type Page } from "@playwright/test";

async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, "page must not scroll horizontally").toBeLessThanOrEqual(0);
}

const resultCount = async (page: Page) =>
  Number((await page.getByTestId("result-count").innerText()).match(/\d+/)?.[0]);

test.describe("category listing", () => {
  test("renders breadcrumb, heading, product cards and canonical", async ({ page }) => {
    await page.goto("/kategorija/zene");
    await expect(page.getByRole("heading", { level: 1, name: "Žene" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Putanja" })).toContainText("Početna");
    const cards = page.getByTestId("product-grid").getByRole("link");
    expect(await cards.count()).toBeGreaterThan(0);
    await expect(cards.first()).toHaveAttribute("href", /^\/proizvod\//);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /\/kategorija\/zene$/,
    );
    await noHorizontalOverflow(page);
  });

  test("subcategory chips navigate", async ({ page }) => {
    await page.goto("/kategorija/zene");
    await page.getByRole("link", { name: "Haljine", exact: true }).last().click();
    await expect(page).toHaveURL(/\/kategorija\/zene-haljine$/);
    await expect(page.getByRole("heading", { level: 1, name: "Haljine" })).toBeVisible();
  });

  test("size filter updates URL and results", async ({ page, isMobile }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desktop",
      "sidebar filters are desktop; mobile has its own test",
    );
    test.skip(isMobile);
    await page.goto("/kategorija/zene");
    const before = await resultCount(page);
    const sidebar = page.getByRole("complementary", { name: "Filteri" });
    await sidebar.getByRole("button", { name: "Veličina S" }).click();
    await expect(page).toHaveURL(/velicina=S/);
    await expect(sidebar.getByRole("button", { name: "Veličina S" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const after = await resultCount(page);
    expect(after).toBeLessThanOrEqual(before);
    await expect(page.getByRole("group", { name: "Aktivni filteri" })).toContainText("Veličina S");

    // Canonical ignores the filter.
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /\/kategorija\/zene$/,
    );

    // Sorting keeps the filter.
    await page.getByLabel("Sortiraj:").selectOption("cijena-rastuce");
    await expect(page).toHaveURL(/velicina=S.*sortiraj=cijena-rastuce/);

    // Removing the chip clears it.
    await page.getByRole("link", { name: /Veličina S/ }).click();
    await expect(page).not.toHaveURL(/velicina=/);
  });

  test("mobile filter panel opens as a bottom sheet and applies a filter", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "bottom sheet is for phones and tablets");
    await page.goto("/kategorija/zene");
    const open = page.getByRole("button", { name: /^Filteri/ });
    await open.click();
    const sheet = page.getByRole("dialog", { name: "Filteri" });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("checkbox", { name: "Samo dostupno" }).check();
    await expect(page).toHaveURL(/dostupno=1/);
    await sheet.getByRole("button", { name: /Prikaži artikle/ }).click();
    await expect(sheet).toBeHidden();
    await expect(open).toContainText("(1)");
    await noHorizontalOverflow(page);
  });

  test("invalid params never break the page", async ({ page }) => {
    const response = await page.goto(
      "/kategorija/zene?stranica=abc&cijena_od=-5&boja=%3Cscript%3E&sortiraj=x&velicina=",
    );
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: "Žene" })).toBeVisible();
  });

  test("unknown category shows the 404 page", async ({ page }) => {
    await page.goto("/kategorija/ne-postoji");
    await expect(
      page.getByRole("heading", { level: 1, name: "Stranica nije pronađena" }),
    ).toBeVisible();
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  });
});

test.describe("akcija and novo", () => {
  test("/akcija lists only discounted products", async ({ page }) => {
    await page.goto("/akcija");
    await expect(page.getByRole("heading", { level: 1, name: "Akcija" })).toBeVisible();
    const grid = page.getByTestId("product-grid");
    if ((await resultCount(page)) > 0) {
      // Every card shows a struck-through old price.
      const cards = grid.locator("article");
      const n = await cards.count();
      for (let i = 0; i < n; i++) await expect(cards.nth(i).locator("s")).toHaveCount(1);
    }
    await noHorizontalOverflow(page);
  });

  test("/novo renders the listing", async ({ page }) => {
    await page.goto("/novo");
    await expect(page.getByRole("heading", { level: 1, name: "Novo u ponudi" })).toBeVisible();
    expect(await resultCount(page)).toBeGreaterThan(0);
    await noHorizontalOverflow(page);
  });
});
