import { escapeHtml } from "@/server/email/escape";
import { LIMITS } from "@/shared/limits";

import { button, emailLayout, type RenderedEmail } from "./layout";
import type { EmailPlaceholder } from "./templates";

/**
 * Pure renderer: editable plain text with {{placeholders}} → branded HTML and
 * plain text. Also runs in the browser for the admin preview.
 *
 * - Everything is escaped, the shop's text and the values alike.
 * - Values are inserted in one pass: a customer called "{{actionUrl}}" stays
 *   just that.
 * - A line whose placeholders are all empty disappears ("Praćenje: {{trackingUrl}}"
 *   when the courier has no tracking link).
 */
export type EmailRows = readonly (readonly [label: string, value: string])[];
export type EmailVars = Partial<Record<EmailPlaceholder, string | EmailRows | null>>;

const TOKEN = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g;
const LINKS: ReadonlySet<string> = new Set(["actionUrl", "adminUrl", "trackingUrl"]);
const BUTTONS: ReadonlySet<string> = new Set(["actionUrl", "adminUrl"]);

/** Names used in a text, without duplicates. */
export const placeholdersIn = (text: string): string[] => [
  ...new Set([...text.matchAll(TOKEN)].map((m) => m[1]!)),
];

type Value = string | EmailRows;
const isRows = (value: Value): value is EmailRows => typeof value !== "string";
const asText = (value: Value): string =>
  isRows(value) ? value.map(([label, amount]) => `${label} – ${amount}`).join("\n") : value;
const breaks = (html: string) => html.replace(/\r?\n/g, "<br>");

function linkHtml(url: string): string {
  const safe = escapeHtml(url);
  return `<a href="${safe}" style="color:#16213A;word-break:break-all">${safe}</a>`;
}

function rowsHtml(rows: EmailRows): string {
  const cell = "padding:10px 0;border-bottom:1px solid #ECE7DF;vertical-align:top";
  const body = rows
    .map(
      ([label, value]) =>
        `<tr><td style="${cell}">${escapeHtml(label)}</td><td style="${cell};padding-left:16px;text-align:right;white-space:nowrap">${escapeHtml(value)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;font-size:15px">${body}</table>`;
}

export function renderEmail(
  template: { subject: string; body: string; buttonLabel?: string },
  vars: EmailVars,
): RenderedEmail {
  const valueOf = (name: string): Value => vars[name as EmailPlaceholder] ?? "";
  const fill = (line: string) => line.replace(TOKEN, (_, name: string) => asText(valueOf(name)));

  // Control characters (line breaks above all) must never reach a mail header.
  const subject = fill(template.subject)
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ")
    .trim()
    .slice(0, LIMITS.EMAIL_SUBJECT_MAX);

  const html: string[] = [];
  const text: string[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length > 0) {
      html.push(`<p style="margin:0 0 16px">${paragraph.join("<br>")}</p>`);
    }
    paragraph = [];
  };

  for (const raw of template.body.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "") {
      flush();
      if (text.length > 0 && text.at(-1) !== "") text.push("");
      continue;
    }
    const names = placeholdersIn(line);
    if (names.length > 0 && names.every((name) => valueOf(name).length === 0)) continue;
    text.push(fill(line));

    const only = names.length === 1 && line.replace(TOKEN, "") === "" ? names[0]! : null;
    const value = only === null ? "" : valueOf(only);
    if (only !== null && isRows(value)) {
      flush();
      html.push(rowsHtml(value));
    } else if (only !== null && BUTTONS.has(only)) {
      flush();
      html.push(button(template.buttonLabel ?? "Otvori", asText(value)));
    } else {
      let out = "";
      let end = 0;
      for (const match of line.matchAll(TOKEN)) {
        const inserted = asText(valueOf(match[1]!));
        out += escapeHtml(line.slice(end, match.index));
        out += LINKS.has(match[1]!) && inserted ? linkHtml(inserted) : breaks(escapeHtml(inserted));
        end = match.index + match[0].length;
      }
      paragraph.push(out + escapeHtml(line.slice(end)));
    }
  }
  flush();
  while (text.at(-1) === "") text.pop();

  return {
    subject,
    html: emailLayout({ title: subject, bodyHtml: html.join("\n") }),
    text: text.join("\n"),
  };
}
