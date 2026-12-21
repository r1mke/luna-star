import { escapeHtml } from "@/server/email/escape";

/**
 * Brand e-mail shell (table layout + inline styles for e-mail clients).
 * `bodyHtml` must already be escaped — build it with `escapeHtml` / `p()` /
 * `button()` below. Editable texts are turned into it by render.ts.
 */
const NAVY = "#16213A";
const CREAM = "#F6F1E9";
const MUTED = "#5D6475";
const LINE = "#ECE7DF";

export function emailLayout({ title, bodyHtml }: { title: string; bodyHtml: string }): string {
  return `<!doctype html>
<html lang="bs">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:${CREAM};font-family:Manrope,Arial,sans-serif;color:${NAVY}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM};padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid ${LINE}">
<tr><td style="padding:24px 32px;border-bottom:1px solid ${LINE};text-align:center">
<span style="font-family:'Cormorant Garamond',Georgia,serif;font-size:28px;font-weight:600;color:${NAVY}">Luna Star</span>
<span style="color:#B8914A;font-size:16px" aria-hidden="true">&#10022;</span>
</td></tr>
<tr><td style="padding:32px;font-size:15px;line-height:1.6">
<h1 style="margin:0 0 16px;font-family:'Cormorant Garamond',Georgia,serif;font-size:28px;line-height:1.25;font-weight:500">${escapeHtml(title)}</h1>
${bodyHtml}
</td></tr>
<tr><td style="padding:20px 32px;border-top:1px solid ${LINE};font-size:12px;color:${MUTED};text-align:center">
Luna Star · izmišljeni butik, demo projekat · Kakanj, BiH
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

/** Paragraph from plain text (escaped). */
export function p(text: string): string {
  return `<p style="margin:0 0 16px">${escapeHtml(text)}</p>`;
}

/** Call-to-action button; `href` is escaped as an attribute value. */
export function button(label: string, href: string): string {
  return `<p style="margin:24px 0"><a href="${escapeHtml(href)}" style="display:inline-block;background:${NAVY};color:#ffffff;text-decoration:none;font-weight:600;padding:14px 28px">${escapeHtml(label)}</a></p>
<p style="margin:0 0 16px;font-size:13px;color:${MUTED}">Ako dugme ne radi, kopirajte ovaj link u preglednik:<br><span style="word-break:break-all">${escapeHtml(href)}</span></p>`;
}

export type RenderedEmail = { subject: string; html: string; text: string };
