import { expect, test } from "@playwright/test";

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
