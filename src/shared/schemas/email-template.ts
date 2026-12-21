/** Admin → E-mail obavijesti. The same rules run in the form and on the server. */
import { placeholdersIn } from "@/emails/render";
import { EMAIL_TEMPLATE_KEYS, emailTemplate, type EmailTemplateKey } from "@/emails/templates";
import { LIMITS } from "@/shared/limits";
import { MESSAGES, z } from "@/shared/validation/messages";

import { checkboxSchema } from "./admin-common";

const keySchema = z.enum(EMAIL_TEMPLATE_KEYS as [EmailTemplateKey, ...EmailTemplateKey[]], {
  error: MESSAGES.invalidOption,
});
export const emailTemplateKeySchema = z.object({ key: keySchema });

const tag = (name: string) => `{{${name}}}`;

export const emailTemplateFormSchema = z
  .object({
    key: keySchema,
    subject: z
      .string()
      .trim()
      .min(1)
      .max(LIMITS.EMAIL_SUBJECT_MAX)
      .regex(/^[^\r\n]*$/, { error: "Naslov mora biti u jednom redu" }),
    // Browsers submit textareas with CRLF; one form keeps lengths and comparisons stable.
    body: z
      .string()
      .transform((v) => v.replace(/\r\n?/g, "\n").trim())
      .pipe(z.string().min(1).max(LIMITS.EMAIL_BODY_MAX)),
    enabled: checkboxSchema,
  })
  .superRefine(({ key, subject, body }, ctx) => {
    const { placeholders, required = [] } = emailTemplate(key);
    const allowed: readonly string[] = placeholders;
    for (const [field, text] of [
      ["subject", subject],
      ["body", body],
    ] as const) {
      const unknown = placeholdersIn(text).filter((name) => !allowed.includes(name));
      if (unknown.length > 0) {
        ctx.addIssue({
          code: "custom",
          path: [field],
          message: `Ova obavijest ne poznaje oznaku: ${unknown.map(tag).join(", ")}`,
        });
      } else if (/\{\{|\}\}/.test(text.replace(/\{\{\s*[A-Za-z0-9_]+\s*\}\}/g, ""))) {
        ctx.addIssue({
          code: "custom",
          path: [field],
          message: "Oznaka nije ispravno napisana. Primjer: {{customerName}}",
        });
      }
    }
    const missing = required.filter((name) => !placeholdersIn(body).includes(name));
    if (missing.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["body"],
        message: `Tekst mora sadržavati: ${missing.map(tag).join(", ")}`,
      });
    }
  });
export type EmailTemplateForm = z.output<typeof emailTemplateFormSchema>;
