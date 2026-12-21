import { describe, expect, it } from "vitest";

import { placeholdersIn, renderEmail } from "./render";
import { SAMPLE_EMAIL_VARS } from "./sample";
import { EMAIL_PLACEHOLDERS, EMAIL_TEMPLATE_KEYS, emailTemplate } from "./templates";

const render = (body: string, vars = {}, subject = "Naslov") =>
  renderEmail({ subject, body, buttonLabel: "Otvori" }, vars);

describe("renderEmail", () => {
  it("escapes HTML in values and in the shop's own text", () => {
    const evil = `<img src=x onerror="alert(1)">`;
    const mail = render(
      "Zdravo {{customerName}} <b>x</b>\n\n{{orderItems}}\n\n{{shippingAddress}}",
      { customerName: evil, orderItems: [[evil, evil]], shippingAddress: `${evil}\n${evil}` },
      "{{customerName}}",
    );
    expect(mail.html).not.toContain("<img");
    expect(mail.html).not.toContain("<b>");
    expect(mail.html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(mail.text).toContain(evil);
  });

  it("does not expand placeholders that come from a value", () => {
    const vars = { customerName: "{{actionUrl}}", actionUrl: "https://x.ba/tajna" };
    const mail = render("Zdravo {{customerName}}", vars, "{{customerName}}");
    expect(mail.text).toBe("Zdravo {{actionUrl}}");
    expect(mail.html).not.toContain("tajna");
    expect(mail.subject).toBe("{{actionUrl}}");
  });

  it("keeps the subject on one line and within the limit", () => {
    const name = `Amra\r\nBcc: x@example.com${"a".repeat(300)}`;
    const { subject } = render("x", { customerName: name }, "Za {{customerName}}");
    expect(subject).toMatch(/^Za Amra Bcc: x@example\.coma+$/);
    expect(subject).toHaveLength(150);
  });

  it("drops a line only when all of its placeholders are empty", () => {
    const body =
      "Broj: {{trackingNumber}}\nPraćenje: {{trackingUrl}}\n{{shopPhone}} · {{shopHours}}\nKraj";
    expect(render(body, { trackingNumber: "A1", trackingUrl: null, shopPhone: "062" }).text).toBe(
      "Broj: A1\n062 · \nKraj",
    );
  });

  it("turns a link alone on its line into a button and links the rest", () => {
    const vars = { actionUrl: "https://x.ba/a?b=1&c=2" };
    const alone = render("Prvo\n\n{{actionUrl}}", vars);
    expect(alone.html).toContain(">Otvori</a>");
    expect(alone.html).toContain(`href="https://x.ba/a?b=1&amp;c=2"`);
    expect(alone.text).toBe("Prvo\n\nhttps://x.ba/a?b=1&c=2");
    const inline = render("Ovdje: {{actionUrl}}", vars);
    expect(inline.html).not.toContain(">Otvori</a>");
    expect(inline.html).toContain(`Ovdje: <a href="https://x.ba/a?b=1&amp;c=2"`);
  });

  it("starts paragraphs at blank lines, also with Windows line ends", () => {
    const { html, text } = render("A\r\nB\r\n\r\n\r\nC\r\n");
    expect(html).toContain("A<br>B</p>");
    expect(text).toBe("A\nB\n\nC");
  });
});

describe("default templates", () => {
  it.each(EMAIL_TEMPLATE_KEYS)("%s uses only its placeholders and renders completely", (key) => {
    const template = emailTemplate(key);
    const used = placeholdersIn(`${template.subject}\n${template.body}`);
    expect(template.placeholders).toEqual(expect.arrayContaining(used));
    expect(Object.keys(EMAIL_PLACEHOLDERS)).toEqual(expect.arrayContaining(used));
    expect(placeholdersIn(template.body)).toEqual(
      expect.arrayContaining([...(template.required ?? [])]),
    );
    const mail = renderEmail(template, SAMPLE_EMAIL_VARS);
    for (const part of [mail.subject, mail.html, mail.text]) {
      expect(part).not.toMatch(/\{\{|undefined|null/);
    }
  });
});
