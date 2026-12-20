import { expect, test } from "@playwright/test";

test.describe("search", () => {
  test("results page finds džemper typed without diacritics", async ({ page }) => {
    await page.goto("/pretraga?q=dzemper");
    await expect(page.getByRole("heading", { level: 1, name: "Pretraga" })).toBeVisible();
    await expect(page.getByText(/Pronađeno \d+ artik/)).toBeVisible();
    await expect(page.getByRole("link", { name: /Pleteni džemper/ })).toBeVisible();
  });

  test("results page is noindex", async ({ page }) => {
    await page.goto("/pretraga?q=majica");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("empty results suggest categories", async ({ page }) => {
    await page.goto("/pretraga?q=xyzqwerty");
    await expect(page.getByRole("heading", { name: /Nema rezultata/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Popularne kategorije" })).toBeVisible();
    // Scoped: the header and footer also link to "Žene".
    const popular = page.getByRole("region", { name: "Popularne kategorije" });
    await expect(popular.getByRole("link", { name: "Žene" })).toBeVisible();
  });

  test("suggestions appear while typing and open the product", async ({ page }) => {
    await page.goto("/pretraga");
    const box = page.getByRole("combobox", { name: "Pretraži proizvode" });
    await box.fill("dukse");
    const options = page.getByRole("option");
    await expect(options.first()).toBeVisible();
    await expect(page.getByRole("listbox")).toContainText("Dukserica");
    await expect(box).toHaveAttribute("aria-expanded", "true");

    await box.press("ArrowDown");
    await expect(options.first()).toHaveAttribute("aria-selected", "true");
    await box.press("Enter");
    await expect(page).toHaveURL(/\/proizvod\/dukserica/);
  });

  test("submitting the form goes to the results page", async ({ page }) => {
    await page.goto("/pretraga");
    const box = page.getByRole("combobox", { name: "Pretraži proizvode" });
    await box.fill("jakna");
    await box.press("Enter");
    await expect(page).toHaveURL(/\/pretraga\?q=jakna/);
    await expect(page.getByRole("link", { name: /traper jakna/i }).first()).toBeVisible();
  });
});
