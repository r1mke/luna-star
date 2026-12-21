import "server-only";

import { SAMPLE_EMAIL_VARS } from "@/emails/sample";
import { renderEmail } from "@/emails/render";
import {
  EMAIL_TEMPLATE_KEYS,
  emailTemplate,
  type EmailTemplateDefinition,
  type EmailTemplateKey,
} from "@/emails/templates";
import { db } from "@/server/db";
import { sendEmail } from "@/server/email/send";
import { loadEmailTemplate } from "@/server/email/send-template";
import { rateLimit } from "@/server/rate-limit";
import { LIMITS } from "@/shared/limits";
import type { EmailTemplateForm } from "@/shared/schemas/email-template";

export type EmailTemplateListItem = {
  key: EmailTemplateKey;
  name: string;
  audience: EmailTemplateDefinition["audience"];
  alwaysOn: boolean;
  enabled: boolean;
  customized: boolean;
};

export async function listEmailTemplates(): Promise<EmailTemplateListItem[]> {
  const rows = await db.emailTemplate.findMany({
    select: { key: true, enabled: true, customized: true },
  });
  const byKey = new Map(rows.map((row) => [row.key, row]));
  return EMAIL_TEMPLATE_KEYS.map((key) => {
    const { name, audience, alwaysOn = false } = emailTemplate(key);
    const row = byKey.get(key);
    return {
      key,
      name,
      audience,
      alwaysOn,
      enabled: alwaysOn || (row?.enabled ?? true),
      customized: row?.customized ?? false,
    };
  });
}

/** Saves the shop's text. A text equal to the default keeps following the default. */
export async function saveEmailTemplate(form: EmailTemplateForm): Promise<void> {
  const { key, subject, body } = form;
  const definition = emailTemplate(key);
  const data = {
    name: definition.name,
    subject,
    body,
    enabled: definition.alwaysOn === true || form.enabled,
    customized: subject !== definition.subject || body !== definition.body,
  };
  await db.emailTemplate.upsert({ where: { key }, create: { key, ...data }, update: data });
}

/** Back to the default text; on/off stays as it is. */
export async function resetEmailTemplate(key: EmailTemplateKey): Promise<void> {
  const { subject, body } = emailTemplate(key);
  await db.emailTemplate.updateMany({
    where: { key },
    data: { subject, body, customized: false },
  });
}

const TEST_LIMIT = { limit: 10, windowMs: 60 * 60_000 } as const;

/** Sends the saved text with made-up data to the signed-in owner. */
export async function sendTestEmail(
  key: EmailTemplateKey,
  user: { id: string; email: string },
): Promise<"sent" | "failed" | "rate_limited"> {
  if (!(await rateLimit(`email-test:${user.id}`, TEST_LIMIT)).ok) return "rate_limited";
  const mail = renderEmail(await loadEmailTemplate(key), SAMPLE_EMAIL_VARS);
  const { ok } = await sendEmail({
    ...mail,
    to: user.email,
    subject: `[Test] ${mail.subject}`.slice(0, LIMITS.EMAIL_SUBJECT_MAX),
    templateKey: `test.${key}`,
  });
  return ok ? "sent" : "failed";
}
