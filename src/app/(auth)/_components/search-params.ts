export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** First value of a search param, or undefined. */
export function param(sp: Record<string, string | string[] | undefined>, key: string) {
  const v = sp[key];
  return Array.isArray(v) ? v[0] : v;
}
