import { expect, test } from "@playwright/test";

const PAGES = [
  { path: "/dostava-i-placanje", title: "Dostava i plaćanje", text: "pouzećem" },
  { path: "/zamjena-i-povrat", title: "Zamjena i povrat", text: "14 dana" },
  { path: "/uslovi-koristenja", title: "Uslovi korištenja", text: "Prodavac" },
  { path: "/privatnost", title: "Politika privatnosti", text: "Koje podatke prikupljamo" },
  { path: "/tabela-velicina", title: "Tabela veličina", text: "XXL" },
  { path: "/poklon-bonovi", title: "Poklon bonovi", text: "samo u butiku" },
  { path: "/kontakt", title: "Kontakt", text: "062 888 929" },
] as const;

test.describe("info pages", () => {
  for (const { path, title, text } of PAGES) {
    test(`${path} renders its heading and content without overflow`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
      await expect(page.getByRole("main")).toContainText(text);
      await expect(page).toHaveTitle(new RegExp(title));

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, "page must not scroll horizontally").toBeLessThanOrEqual(0);
    });
  }

  test("contact page has a call link, Facebook link and a map", async ({ page }) => {
    await page.goto("/kontakt");
    const main = page.getByRole("main");
    await expect(main.getByRole("link", { name: /Pozovite nas/ })).toHaveAttribute(
      "href",
      "tel:+38762888929",
    );
    await expect(main.getByRole("link", { name: "Facebook stranica" })).toHaveAttribute(
      "href",
      /facebook\.com/,
    );
    await expect(page.locator('iframe[title="Karta: Mavi Star, Kakanj"]')).toHaveAttribute(
      "src",
      /openstreetmap\.org/,
    );
  });

  test("legal drafts carry the hidden review marker", async ({ request }) => {
    for (const path of ["/uslovi-koristenja", "/privatnost"]) {
      const html = await (await request.get(path)).text();
      expect(html).toContain("<!-- nacrt – potvrditi prije lansiranja -->");
    }
  });
});
