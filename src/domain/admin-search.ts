/** Search helpers for admin lists (orders, customers): pure text → match candidates. */

const LETTER_VARIANTS: Record<string, readonly string[]> = {
  c: ["c", "č", "ć"],
  s: ["s", "š"],
  z: ["z", "ž"],
};

const MAX_VARIANTS = 48;

/**
 * Spellings of a search word with Bosnian diacritics, so "begic" also finds
 * "Begić" and "djuric" finds "Đurić". The typed form is always first; at most
 * 48 spellings are produced.
 */
export function diacriticVariants(word: string): string[] {
  const lower = word.toLowerCase();
  const bases = lower.includes("dj") ? [lower, lower.replaceAll("dj", "đ")] : [lower];
  const out = new Set<string>([lower]);
  for (const base of bases) {
    let forms = [""];
    for (const letter of base) {
      const options = LETTER_VARIANTS[letter] ?? [letter];
      const fits = forms.length * options.length <= MAX_VARIANTS / bases.length;
      forms = forms.flatMap((form) => (fits ? options : [letter]).map((o) => form + o));
    }
    for (const form of forms) out.add(form);
  }
  return [...out].slice(0, MAX_VARIANTS);
}

/**
 * Digits to look for in stored E.164 phones: "062 888 929", "+387 62 888" and
 * "0038762…" all become part of "38762888929". Null when the text is not a
 * phone fragment (letters, or fewer than 3 digits).
 */
export function phoneSearchDigits(query: string): string | null {
  if (!/^[\d\s+\-/().]+$/.test(query)) return null;
  const digits = query.replace(/\D/g, "").replace(/^00/, "").replace(/^0/, "");
  return digits.length >= 3 ? digits : null;
}
