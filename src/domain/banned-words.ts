/**
 * Brand-name guard (docs/01-analiza.md §10): products are not original branded
 * goods, so banned words may never be published. Matching ignores case,
 * diacritics and punctuation and respects word boundaries: "GUČČI", "Louis-Vuitton"
 * match, "lv" does not match inside "svilva".
 */
import { foldSearchText } from "./search-text";

/** Banned words found in `text`, in list order, as stored (no duplicates). */
export function findBannedWords(text: string, bannedWords: readonly string[]): string[] {
  const haystack = ` ${foldSearchText(text)} `;
  if (haystack.trim() === "") return [];
  const found = bannedWords.filter((word) => {
    const needle = foldSearchText(word);
    return needle !== "" && haystack.includes(` ${needle} `);
  });
  return [...new Set(found)];
}

export type ProductTexts = {
  name: string;
  slug?: string | null;
  description?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  composition?: string | null;
  careInstructions?: string | null;
  imageAlts?: readonly string[];
};

export type BannedWordHit = { field: keyof ProductTexts; word: string };

/** Bosnian names of the checked fields. */
export const PRODUCT_TEXT_LABELS: Record<keyof ProductTexts, string> = {
  name: "naziv",
  slug: "adresa stranice",
  description: "opis",
  seoTitle: "SEO naslov",
  seoDescription: "SEO opis",
  composition: "sastav",
  careInstructions: "održavanje",
  imageAlts: "opis fotografije",
};

/** Every banned word in the product's public texts, per field. */
export function bannedWordHits(
  texts: ProductTexts,
  bannedWords: readonly string[],
): BannedWordHit[] {
  return (Object.keys(PRODUCT_TEXT_LABELS) as (keyof ProductTexts)[]).flatMap((field) => {
    // Images are checked one by one, so a phrase never matches across two alts.
    const values = field === "imageAlts" ? (texts.imageAlts ?? []) : [texts[field] ?? ""];
    const words = new Set(values.flatMap((value) => findBannedWords(value, bannedWords)));
    return [...words].map((word) => ({ field, word }));
  });
}

/** "„gucci” (naziv, opis), „nike” (SEO naslov)" */
export function describeBannedWords(hits: readonly BannedWordHit[]): string {
  const byWord = new Map<string, string[]>();
  for (const { word, field } of hits) {
    byWord.set(word, [...(byWord.get(word) ?? []), PRODUCT_TEXT_LABELS[field]]);
  }
  return [...byWord].map(([word, fields]) => `„${word}” (${fields.join(", ")})`).join(", ");
}
