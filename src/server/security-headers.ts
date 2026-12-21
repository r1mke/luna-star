/**
 * Security headers of every response (next.config.ts).
 *
 * Scripts allow 'unsafe-inline': pages are prerendered, and Next puts inline
 * scripts in them that a per-request nonce cannot reach. The policy still
 * blocks scripts, frames, forms and connections to any other site.
 */
export function contentSecurityPolicy({
  dev,
  https,
  cloudinary,
}: {
  /** React needs eval, and hot reload a web socket, only in development. */
  dev: boolean;
  /** Deployed site: load everything over https. Local servers have no certificate. */
  https: boolean;
  cloudinary: boolean;
}): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", ...(cloudinary ? ["https://res.cloudinary.com"] : [])],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", ...(dev ? ["ws:"] : [])],
    // The map on the contact page.
    "frame-src": ["'self'", "https://www.openstreetmap.org"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
    ...(https && { "upgrade-insecure-requests": [] }),
  };
  return Object.entries(directives)
    .map(([name, values]) => [name, ...values].join(" "))
    .join("; ");
}
