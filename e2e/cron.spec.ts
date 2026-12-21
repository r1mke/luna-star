import { expect, test } from "@playwright/test";

const URL = "/api/cron/exchange-expiry";

test("cron endpoints refuse callers without the secret", async ({ request }) => {
  expect((await request.get(URL)).status()).toBe(401);
  const wrong = await request.get(URL, { headers: { authorization: "Bearer pogresno" } });
  expect(wrong.status()).toBe(401);
});
