import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import { withDb } from "./helpers/auth";

const indexable = process.env.SITE_INDEXABLE === "true";

test.describe("SEO while not indexable", () => {
  test.skip(indexable, "Site is configured as indexable");

  test("robots.txt disallows everything", async ({ request }) => {
    const response = await request.get("/robots.txt");
    expect(response.ok()).toBe(true);
    expect(await response.text()).toContain("Disallow: /");
  });

  test("pages send X-Robots-Tag: noindex", async ({ request }) => {
    const response = await request.get("/");
    expect(response.headers()["x-robots-tag"]).toContain("noindex");
  });
});

test("admin is always noindex", async ({ request }) => {
  const response = await request.get("/admin");
  expect(response.headers()["x-robots-tag"]).toContain("noindex");
});

test("security headers are set", async ({ request }) => {
  const headers = (await request.get("/")).headers();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
});

/** Every JSON-LD block of the page, parsed (invalid JSON fails here). */
const jsonLd = async (page: Page): Promise<Record<string, unknown>[]> =>
  (await page.locator('script[type="application/ld+json"]').allTextContents()).map((text) =>
    JSON.parse(text),
  );

test.describe("structured data, sitemap and feed", () => {
  test("homepage describes the boutique", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /og\.jpg/);
    const [data] = await jsonLd(page);
    expect(JSON.stringify(data)).toContain("ClothingStore");
  });

  test("products from the sitemap have offers, a canonical and a share image", async ({
    page,
    request,
  }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname);
    expect(paths).toContain("/kategorija/zene");
    expect(paths.some((p) => /admin|moj-nalog|korpa/.test(p))).toBe(false);
    const path = paths.find((p) => p.startsWith("/proizvod/") && p.includes("majica"))!;
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`${path}$`),
    );
    await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute(
      "content",
      /^https?:/,
    );
    const text = JSON.stringify(await jsonLd(page));
    expect(text).toContain('"priceCurrency":"BAM"');
    expect(text).toContain("BreadcrumbList");
  });

  test("Googlebot gets description and canonical inside <head>", async ({ request }) => {
    const html = await (
      await request.get("/kategorija/zene", {
        headers: { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" },
      })
    ).text();
    const head = html.slice(0, html.indexOf("</head>"));
    expect(head).toContain('name="description"');
    expect(head).toContain('rel="canonical"');
  });

  test("the feed is valid XML with prices in BAM", async ({ page, request }) => {
    const response = await request.get("/feed/proizvodi.xml");
    expect(response.headers()["content-type"]).toContain("application/xml");
    await page.goto("/kontakt");
    const result = await page.evaluate(
      (xml) => {
        const doc = new DOMParser().parseFromString(xml, "application/xml");
        return {
          broken: doc.querySelector("parsererror") !== null,
          items: doc.querySelectorAll("item").length,
          brands: [...new Set([...doc.getElementsByTagName("g:brand")].map((b) => b.textContent))],
        };
      },
      await response.text(),
    );
    expect(result.broken).toBe(false);
    expect(result.items).toBeGreaterThan(0);
    expect(result.brands).toEqual(["Luna Star"]);
  });

  test("unknown products and categories answer 404, old addresses 308", async ({
    page,
    request,
  }) => {
    for (const path of ["/proizvod/nema-ovoga", "/kategorija/nema-ovoga", "/proizvod/Ne%20valja"]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(404);
      await expect(page.getByRole("heading", { name: /nije pronađen/ })).toBeVisible();
    }

    const old = `stari-${randomUUID()}`;
    await withDb((db) =>
      db.query(
        `INSERT INTO "SlugRedirect" (kind, slug, "categoryId")
         SELECT 'CATEGORY', $1, id FROM "Category" WHERE slug = 'zene'`,
        [old],
      ),
    );
    const moved = await request.get(`/kategorija/${old}?stranica=2`, { maxRedirects: 0 });
    expect(moved.status()).toBe(308);
    expect(moved.headers().location).toMatch(/\/kategorija\/zene\?stranica=2$/);
    await withDb((db) => db.query(`DELETE FROM "SlugRedirect" WHERE slug = $1`, [old]));
  });
});
