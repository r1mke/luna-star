/**
 * Open-redirect protection for `?redirect=` parameters. Pure; safe to import
 * on the client.
 *
 * Only same-origin relative paths are allowed ("/a/b?c#d"). Rejected:
 * absolute URLs, protocol-relative "//host", backslash tricks ("/\host" —
 * browsers treat "\" like "/"), control characters and anything that
 * resolves to another origin.
 */
const BASE = "http://redirect.invalid";

export function safeRedirect(target: unknown, fallback = "/"): string {
  if (typeof target !== "string") return fallback;
  if (target.length === 0 || target.length > 1000) return fallback;
  if (!target.startsWith("/") || target.startsWith("//")) return fallback;
  // Backslashes and control/whitespace characters (incl. tab/newline, which
  // URL parsing strips) are never needed in our paths.
  if (/[\\\u0000-\u0020\u007f]/.test(target)) return fallback;
  let url: URL;
  try {
    url = new URL(target, BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== BASE) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Admin login only returns into the admin panel. */
export function safeAdminRedirect(target: unknown): string {
  const path = safeRedirect(target, "/admin");
  const isAdminPath = path === "/admin" || /^\/admin[/?#]/.test(path);
  return isAdminPath && !path.startsWith("/admin/prijava") ? path : "/admin";
}
