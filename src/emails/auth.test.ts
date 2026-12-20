import { describe, expect, it } from "vitest";

import { alreadyRegisteredTemplate, resetPasswordTemplate, verifyEmailTemplate } from "./auth";

const evil = `<img src=x onerror="alert(1)">`;

describe("auth e-mail templates", () => {
  it("escapes user-provided names and links in HTML", () => {
    for (const mail of [
      verifyEmailTemplate({ name: evil, url: `https://x.ba/a?b=1&c="2"` }),
      resetPasswordTemplate({ name: evil, url: "https://x.ba/r" }),
      alreadyRegisteredTemplate({
        name: evil,
        loginUrl: "https://x.ba/l",
        resetUrl: "https://x.ba/z",
      }),
    ]) {
      expect(mail.html).not.toContain("<img");
      expect(mail.html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
      expect(mail.subject).toMatch(/Mavi Star$/);
    }
  });

  it("includes the link in both HTML (escaped) and text", () => {
    const url = "https://mavistar.ba/potvrda-emaila?token=abc&x=1";
    const mail = verifyEmailTemplate({ name: "Amra", url });
    expect(mail.text).toContain(url);
    expect(mail.html).toContain("token=abc&amp;x=1");
    expect(mail.text).toContain("Pozdrav Amra,");
  });
});
