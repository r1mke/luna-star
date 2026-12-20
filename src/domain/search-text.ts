/**
 * Search text normalization (pure). Customers often type without Bosnian
 * diacritics ("dzemper", "cokolada", "djon"), so both the query and the
 * indexed text are folded the same way: lower case, č ć → c, š → s, ž → z,
 * đ → dj, any other accent stripped, everything that is not a letter or digit
 * becomes a separator.
 *
 * The SQL side (src/server/catalog/search.ts, `NORMALIZE_SQL`) must fold
 * identically; `search.integration.test.ts` checks both agree.
 */

/** Max tokens used from a query (longer queries are cut; keeps the SQL small). */
export const SEARCH_MAX_TOKENS = 6;
/** Tokens shorter than this are ignored unless they are the only token. */
const MIN_TOKEN_LENGTH = 2;

export function foldSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, "dj")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Folded tokens of a query: only [a-z0-9], deduplicated, at most SEARCH_MAX_TOKENS. */
export function searchTokens(query: string): string[] {
  const all = foldSearchText(query).split(" ").filter(Boolean);
  const long = all.filter((t) => t.length >= MIN_TOKEN_LENGTH);
  const tokens = long.length > 0 ? long : all;
  return [...new Set(tokens)].slice(0, SEARCH_MAX_TOKENS);
}

/**
 * Postgres `to_tsquery('simple', …)` text: every token as a prefix match,
 * all required ("dukse kap" → "dukse:* & kap:*"). Tokens are [a-z0-9] only,
 * so no tsquery operator can be injected; the result is still passed as a
 * bound parameter. Returns null for an empty query.
 */
export function toPrefixTsQuery(tokens: readonly string[]): string | null {
  const safe = tokens.filter((t) => /^[a-z0-9]+$/.test(t));
  return safe.length === 0 ? null : safe.map((t) => `${t}:*`).join(" & ");
}

/** Bosnian plural of "artikal": 1 artikal, 2–4 artikla, 5+ (and 11–14) artikala. */
export function articlesWord(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "artikal";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "artikla";
  return "artikala";
}
