import { expect, test, type Page } from "@playwright/test";

async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, "page must not scroll horizontally").toBeLessThanOrEqual(0);
}

/**
 * Routes linked from the header that other phase-2/3 branches build (cart,
 * search, account). Until they are merged, Next.js link prefetches for them
 * 404; those (and only those) are tolerated below.
 * All linked routes exist now, so nothing is tolerated.
 */
const PENDING_ROUTES: string[] = [];

test.describe("home page", { tag: "@smoke" }, () => {
  test("renders hero, sections, footer contact and has no layout or console errors", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));
    const failed: string[] = [];
    page.on("response", (res) => {
      if (res.status() >= 400) failed.push(new URL(res.url()).pathname);
    });

    await page.goto("/");

    // Hero (first slide title from the HomepageSection config) is the only h1.
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // Product grids from PRODUCT_GRID sections link to product pages.
    const grid = page.getByTestId("product-grid").first();
    await expect(grid).toBeVisible();
    const firstProduct = grid.getByRole("link").first();
    await expect(firstProduct).toHaveAttribute("href", /^\/proizvod\/[a-z0-9-]+$/);

    // Category tiles link to category pages.
    await expect(page.locator('main a[href="/kategorija/zene"]').first()).toBeVisible();

    await expect(page.getByRole("banner")).toContainText("Demo projekat za portfolio");

    const footer = page.getByRole("contentinfo");
    await expect(footer).toContainText("Demo ulica 1");
    await expect(footer).toContainText("72240 Kakanj");
    await expect(footer).toContainText("Pon–sub: 09–19 h");
    const phoneLink = footer.getByRole("link", { name: /060 000 000/ });
    await expect(phoneLink).toBeVisible();
    await expect(phoneLink).toHaveAttribute("href", "tel:+38760000000");
    await expect(footer.getByRole("link", { name: "Dostava i plaćanje" })).toHaveAttribute(
      "href",
      "/dostava-i-placanje",
    );

    await noHorizontalOverflow(page);
    await expect(page).toHaveTitle("Luna Star – butik odjeće Kakanj");
    expect(await page.locator("html").getAttribute("lang")).toBe("bs");
    const unexpected = failed.filter((path) => !PENDING_ROUTES.includes(path));
    expect(unexpected).toEqual([]);
    const pendingPrefetches = failed.length;
    const realErrors = consoleErrors.filter(
      (msg, i, all) =>
        !(
          msg.startsWith("Failed to load resource") &&
          all.slice(0, i + 1).filter((m) => m.startsWith("Failed to load resource")).length <=
            pendingPrefetches
        ),
    );
    expect(realErrors).toEqual([]);
  });

  test("touch targets in the footer are at least 44px tall", async ({ page }) => {
    await page.goto("/");
    const box = await page.getByRole("contentinfo").getByRole("link").first().boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  });
});

test.describe("header", () => {
  test("cart badge shows the piece count from localStorage", async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem(
        "mavistar.cart.v1",
        JSON.stringify([
          { variantId: "v1", quantity: 2 },
          { variantId: "v2", quantity: 1 },
        ]),
      );
    });
    await page.goto("/");
    const cart = page.getByRole("link", { name: "Korpa, 3 artikla" });
    await expect(cart).toBeVisible();
    await expect(cart).toHaveAttribute("href", "/korpa");
    await expect(page.getByTestId("cart-count")).toHaveText("3");
  });

  test("no cart badge for an empty cart", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Korpa", exact: true })).toBeVisible();
    await expect(page.getByTestId("cart-count")).toHaveCount(0);
  });

  test("mobile menu opens, traps focus, closes with Esc", async ({ page, isMobile }) => {
    test.skip(!isMobile, "hamburger menu is for phones");
    await page.goto("/");
    const button = page.getByRole("button", { name: "Meni", exact: true });
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true");

    const dialog = page.getByRole("dialog", { name: "Meni" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Žene" })).toBeVisible();

    // Subcategories expand.
    await dialog.getByRole("button", { name: "Podkategorije: Žene" }).click();
    await expect(dialog.getByRole("link", { name: "Haljine" })).toBeVisible();

    // Focus stays inside the drawer.
    for (let i = 0; i < 25; i++) await page.keyboard.press("Tab");
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(button).toBeFocused();

    // A link navigates and closes the drawer.
    await button.click();
    await dialog.getByRole("link", { name: "Muškarci" }).click();
    await expect(page).toHaveURL(/\/kategorija\/muskarci$/);
    await expect(dialog).toBeHidden();
  });

  test("desktop mega menu shows subcategories", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "mega menu is desktop-only");
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Glavna navigacija" });
    const toggle = nav.getByRole("button", { name: "Podkategorije: Žene" });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(nav.getByRole("link", { name: "Haljine" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(nav.getByRole("link", { name: "Haljine" })).toBeHidden();
    await expect(toggle).toBeFocused();
  });
});
