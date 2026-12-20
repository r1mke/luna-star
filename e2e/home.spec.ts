import { expect, test } from "@playwright/test";

test.describe("home page", { tag: "@smoke" }, () => {
  test("renders hero, footer contact and has no layout or console errors", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.goto("/");

    await expect(
      page.getByRole("heading", { level: 1, name: "Vaš stil, naš izbor." }),
    ).toBeVisible();

    const footer = page.getByRole("contentinfo");
    await expect(footer).toContainText("Branilaca bb, Sunce 2");
    await expect(footer).toContainText("72240 Kakanj");
    await expect(footer).toContainText("Pon–sub: 09–19 h");
    const phoneLink = footer.getByRole("link", { name: /062 888 929/ });
    await expect(phoneLink).toBeVisible();
    await expect(phoneLink).toHaveAttribute("href", "tel:+38762888929");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, "page must not scroll horizontally").toBeLessThanOrEqual(0);

    await expect(page).toHaveTitle("Mavi Star – butik odjeće Kakanj");
    expect(await page.locator("html").getAttribute("lang")).toBe("bs");
    expect(consoleErrors).toEqual([]);
  });

  test("touch targets in the footer are at least 44px tall", async ({ page }) => {
    await page.goto("/");
    const box = await page.getByRole("contentinfo").getByRole("link").first().boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  });
});
