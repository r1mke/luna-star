/** Bosnian plural for "artikal": 1 artikal, 2–4 artikla, 5+ artikala (11–14 → artikala). */
export function articlesWord(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "artikal";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "artikla";
  return "artikala";
}
