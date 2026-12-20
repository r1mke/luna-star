import { expect, test } from "@playwright/test";

/**
 * Product page against the seeded test catalog (SEED_CATALOG=true):
 * "Dukserica okruglog izreza" has colors Puder roza, Bijela, Svijetloplava, Krem;
 * "Basic pamučna majica" in Maslinasta has size M sold out (deterministic seed stock).
 */
const PRODUCT = "/proizvod/dukserica-okruglog-izreza";

const galleryImage = (page: import("@playwright/test").Page) =>
  page.getByTestId("product-gallery").locator("img").first();

test.describe("product page", () => {
  test("renders name, price, breadcrumb and no console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      // Category links in the breadcrumb are prefetched; those routes come from
      // another branch (Shop-A), so 404s for missing resources are not counted.
      if (msg.type() === "error" && !msg.text().includes("status of 404")) errors.push(msg.text());
    });

    await page.goto(PRODUCT);
    await expect(
      page.getByRole("heading", { level: 1, name: "Dukserica okruglog izreza" }),
    ).toBeVisible();
    await expect(page.getByTestId("product-price")).toContainText("KM");
    const crumbs = page.getByRole("navigation", { name: "Putanja" });
    await expect(crumbs.getByRole("link", { name: "Žene" })).toBeVisible();
    await expect(page).toHaveTitle(/Dukserica okruglog izreza/);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, "page must not scroll horizontally").toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test("switching the color changes the image and the URL", async ({ page }) => {
    await page.goto(PRODUCT);
    await expect(galleryImage(page)).not.toHaveAttribute("src", /krem/);

    await page.getByRole("button", { name: "Krem", exact: true }).click();
    await expect(page).toHaveURL(/[?&]boja=krem/);
    await expect(page.getByTestId("color-name")).toHaveText("Krem");
    await expect(galleryImage(page)).toHaveAttribute("src", /krem/);

    // The URL is shareable: a fresh load renders the same color on the server.
    await page.reload();
    await expect(page.getByTestId("color-name")).toHaveText("Krem");
    await expect(galleryImage(page)).toHaveAttribute("src", /krem/);
  });

  test("sold-out sizes are disabled", async ({ page }) => {
    await page.goto("/proizvod/basic-pamucna-majica?boja=maslinasta");
    await expect(page.getByTestId("color-name")).toHaveText("Maslinasta");
    await expect(page.getByRole("button", { name: "M, rasprodano" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "S", exact: true })).toBeEnabled();
  });

  test("adding without a size shows a hint; with a size it adds to the cart", async ({ page }) => {
    await page.goto(PRODUCT);
    const add = page.getByTestId("add-to-cart-bar").getByRole("button", {
      name: /Odaberite veličinu|Dodaj u korpu/,
    });

    // aria-disabled (not disabled): it stays clickable to explain what is missing.
    await expect(add).toHaveAttribute("aria-disabled", "true");
    await add.click({ force: true });
    await expect(page.getByRole("alert").filter({ hasText: "odaberite veličinu" })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("mavistar.cart.v1"))).toBeNull();

    await page.getByRole("button", { name: "M", exact: true }).click();
    await expect(page.getByTestId("stock-message")).not.toHaveText("Odaberite veličinu");
    await page.getByRole("button", { name: "Povećaj količinu" }).click();
    await page
      .getByTestId("add-to-cart-bar")
      .getByRole("button", { name: "Dodaj u korpu" })
      .click();

    await expect(page.getByRole("status").filter({ hasText: "Dodano u korpu" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Pogledaj korpu" })).toHaveAttribute(
      "href",
      "/korpa",
    );
    const stored = await page.evaluate(() => localStorage.getItem("mavistar.cart.v1"));
    const lines = JSON.parse(stored ?? "[]") as { variantId: string; quantity: number }[];
    expect(lines).toHaveLength(1);
    expect(lines[0].quantity).toBe(2);
    expect(lines[0].variantId).toMatch(/^\w+$/);
    // Only ids and quantities: never prices.
    expect(stored).not.toMatch(/price/i);
  });

  test("size guide opens in a dialog", async ({ page }) => {
    await page.goto(PRODUCT);
    await page.getByRole("button", { name: "Tabela veličina" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("table")).toContainText("Grudi");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("shows the bundle and related products", async ({ page }) => {
    await page.goto(PRODUCT);
    await expect(page.getByRole("heading", { name: "Kompletiraj izgled" })).toBeVisible();
    await expect(page.getByText(/Cijena kompleta: 95,00 KM/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Možda vam se svidi" })).toBeVisible();
  });

  test("unknown products show the not-found page", async ({ page }) => {
    await page.goto("/proizvod/ne-postoji-ovaj-artikal");
    await expect(page.getByRole("heading", { name: "Proizvod nije pronađen" })).toBeVisible();
  });
});

test.describe("product page on mobile", () => {
  test("the add-to-cart bar is sticky at the bottom", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile only");
    await page.goto(PRODUCT);
    const bar = page.getByTestId("add-to-cart-bar");
    // Scroll a little: the bar (below the fold in the layout) sticks to the bottom.
    await page.evaluate(() => window.scrollTo(0, 200));
    await expect(bar).toBeInViewport();
    const box = await bar.boundingBox();
    const viewport = page.viewportSize();
    expect(box && viewport && Math.round(box.y + box.height)).toBe(viewport?.height);
    expect(await bar.evaluate((el) => getComputedStyle(el).position)).toBe("sticky");
  });
});
