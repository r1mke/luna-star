import { describe, expect, it } from "vitest";

import { EMAIL_TEMPLATE_KEYS, emailTemplate } from "@/emails/templates";
import { LIMITS } from "@/shared/limits";

import { adminFieldErrors } from "./admin-common";
import { emailTemplateFormSchema } from "./email-template";

const valid = { key: "order.confirmed", subject: "Narudžba {{orderNumber}}", body: "Tekst" };
const errors = (input: Record<string, unknown>) => {
  const result = emailTemplateFormSchema.safeParse({ ...valid, ...input });
  return result.success ? {} : adminFieldErrors(result.error);
};

describe("emailTemplateFormSchema", () => {
  it.each(EMAIL_TEMPLATE_KEYS)("accepts the default text of %s unchanged", (key) => {
    const { subject, body } = emailTemplate(key);
    const crlf = body.replaceAll("\n", "\r\n");
    expect(emailTemplateFormSchema.parse({ key, subject, body: crlf, enabled: "on" })).toEqual({
      key,
      subject,
      body,
      enabled: true,
    });
  });

  it("refuses unknown keys and placeholders this e-mail does not have", () => {
    expect(errors({ key: "nema" })).toHaveProperty("key");
    expect(errors({ body: "{{refundAmount}}" }).body).toContain("{{refundAmount}}");
    expect(errors({ subject: "{{nepoznato}}" }).subject).toContain("{{nepoznato}}");
  });

  it("refuses broken placeholders", () => {
    expect(errors({ body: "Zdravo {{customerName}" })).toHaveProperty("body");
    expect(errors({ body: "Zdravo {{ime kupca}}" })).toHaveProperty("body");
  });

  it("requires the link in the password reset", () => {
    const reset = { key: "account.password-reset", subject: "Lozinka" };
    expect(errors({ ...reset, body: "Bez linka" }).body).toContain("{{actionUrl}}");
    expect(errors({ ...reset, body: "Link: {{actionUrl}}" })).toEqual({});
  });

  it("checks lengths and empty texts", () => {
    expect(errors({ subject: " ", body: "\n " })).toMatchObject({
      subject: expect.any(String),
      body: expect.any(String),
    });
    expect(errors({ subject: "a".repeat(LIMITS.EMAIL_SUBJECT_MAX + 1) })).toHaveProperty("subject");
    expect(errors({ body: "a".repeat(LIMITS.EMAIL_BODY_MAX) })).toEqual({});
    expect(errors({ body: "a".repeat(LIMITS.EMAIL_BODY_MAX + 1) })).toHaveProperty("body");
    expect(errors({ subject: "a\nb" })).toHaveProperty("subject");
  });
});
