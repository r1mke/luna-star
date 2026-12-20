/**
 * THE central HTML escaper (CLAUDE.md rule 7). Every user-provided value that
 * goes into e-mail HTML must pass through it. Escaping is not idempotent on
 * purpose: "&lt;" becomes "&amp;lt;", so already-escaped input is shown
 * literally instead of being decoded into markup.
 */
const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).replace(/[&<>"']/g, (ch) => ENTITIES[ch]!);
}
