import "server-only";

import { renderEmail, type EmailVars } from "@/emails/render";
import { emailTemplate, type EmailTemplateKey } from "@/emails/templates";
import { db } from "@/server/db";
import { SETTING_KEYS } from "@/server/settings-keys";
import { parseShopSettings, type ShopSettings } from "@/server/settings-parse";

import { sendEmail, type SendEmailResult } from "./send";

/** The text in force: the shop's own when edited, otherwise the default from code. */
export async function loadEmailTemplate(key: EmailTemplateKey) {
  const definition = emailTemplate(key);
  const row = await db.emailTemplate.findUnique({ where: { key } });
  const { subject, body } = row?.customized ? row : definition;
  return {
    subject,
    body,
    buttonLabel: definition.buttonLabel,
    enabled: definition.alwaysOn === true || (row?.enabled ?? true),
    customized: row?.customized ?? false,
  };
}

/** Read without the cache: e-mails run after the response and must show current contact data. */
export async function loadEmailSettings(): Promise<ShopSettings> {
  const rows = await db.setting.findMany({
    where: { key: { in: Object.values(SETTING_KEYS) } },
    select: { key: true, value: true },
  });
  return parseShopSettings(Object.fromEntries(rows.map((r) => [r.key, r.value])));
}

/** Sends one editable e-mail; null when the shop switched it off. */
export async function sendTemplate({
  key,
  to,
  vars,
  settings,
  orderId,
  exchangeRequestId,
}: {
  key: EmailTemplateKey;
  to: string;
  vars: EmailVars;
  /** Pass when already loaded. */
  settings?: ShopSettings;
  orderId?: string;
  exchangeRequestId?: string;
}): Promise<SendEmailResult | null> {
  const [template, { shop }] = await Promise.all([
    loadEmailTemplate(key),
    settings ?? loadEmailSettings(),
  ]);
  if (!template.enabled) return null;
  const mail = renderEmail(template, { shopPhone: shop.phone, shopHours: shop.hours, ...vars });
  return sendEmail({ to, templateKey: key, orderId, exchangeRequestId, ...mail });
}
