/**
 * Shop URLs used by the product page and search. One place so the supervisor
 * can align them with the routes built by the other agents.
 * TODO(F2 merge): confirm the category route with Shop-A and the info page
 * routes with Shop-C.
 */
export const productHref = (slug: string, colorSlug?: string | null) =>
  colorSlug
    ? `/proizvod/${encodeURIComponent(slug)}?boja=${encodeURIComponent(colorSlug)}`
    : `/proizvod/${encodeURIComponent(slug)}`;

export const categoryHref = (slug: string) => `/kategorija/${encodeURIComponent(slug)}`;

export const INFO_LINKS = {
  shipping: "/dostava-i-placanje",
  exchange: "/zamjena-i-povrat",
  sizeGuide: "/tabela-velicina",
  cart: "/korpa",
} as const;
