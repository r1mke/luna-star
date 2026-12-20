import { expect, test } from "@playwright/test";

test("unknown URL shows the branded Bosnian 404 page", async ({ page }) => {
  const response = await page.goto("/ova-stranica-ne-postoji");
  expect(response?.status()).toBe(404);

  await expect(
    page.getByRole("heading", { level: 1, name: "Stranica nije pronađena" }),
  ).toBeVisible();

  const homeLink = page.getByRole("main").getByRole("link", { name: "Nazad na početnu" });
  await expect(homeLink).toBeVisible();
  await homeLink.click();
  await expect(page).toHaveURL(/\/$/);
  // The home h1 is the admin-editable hero title.
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
