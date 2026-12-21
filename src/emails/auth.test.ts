import { describe, expect, it } from "vitest";

import { alreadyRegisteredTemplate } from "./auth";

describe("already registered notice", () => {
  const mail = alreadyRegisteredTemplate({
    name: `<img src=x onerror="alert(1)">`,
    loginUrl: "https://x.ba/l?a=1&b=2",
    resetUrl: "https://x.ba/z",
  });

  it("escapes user-provided names and links in HTML", () => {
    expect(mail.html).not.toContain("<img");
    expect(mail.html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(mail.html).toContain("a=1&amp;b=2");
    expect(mail.subject).toMatch(/Mavi Star$/);
  });

  it("includes both links as plain text", () => {
    expect(mail.text).toContain("https://x.ba/l?a=1&b=2");
    expect(mail.text).toContain("https://x.ba/z");
  });
});
