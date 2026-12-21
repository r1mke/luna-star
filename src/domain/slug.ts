/** Slug and SKU generation (pure). Uniqueness is checked against values the caller loads. */
import { foldSearchText } from "./search-text";

/** Valid slug shape: lower-case words separated by single dashes. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** "Džemper s đonom" → "dzemper-s-djonom". Empty when the text has no letters or digits. */
export function slugify(text: string, maxLength = 140): string {
  return foldSearchText(text).replace(/ /g, "-").slice(0, maxLength).replace(/-+$/, "");
}

/** `base`, or `base-2`, `base-3`, … – the first one not in `taken`. */
export function uniqueSlug(base: string, taken: Iterable<string>, maxLength = 140): string {
  const used = new Set(taken);
  if (!used.has(base) && base.length <= maxLength) return base;
  for (let n = 2; ; n++) {
    const suffix = `-${n}`;
    const candidate = `${base.slice(0, maxLength - suffix.length).replace(/-+$/, "")}${suffix}`;
    if (!used.has(candidate)) return candidate;
  }
}

/** "Basic pamučna majica" → "BASPAM"; "Torba" → "TOR". */
export function productCode(name: string): string {
  const words = foldSearchText(name).split(" ").filter(Boolean);
  const code = words
    .slice(0, 2)
    .map((w) => w.slice(0, 3))
    .join("")
    .toUpperCase();
  return code || "ART";
}

/** "Bijela" → "BIJ", "Baby plava" → "BPL" (first letter + last word, so "Baby roza" differs). */
export function colorCode(name: string): string {
  const words = foldSearchText(name).split(" ").filter(Boolean);
  if (words.length === 0) return "BOJ";
  const code =
    words.length === 1 ? words[0]!.slice(0, 3) : words[0]![0]! + words.at(-1)!.slice(0, 2);
  return code.toUpperCase();
}

/** "2–3 god." → "2-3", "0–3 mj." → "0-3M", "XL" → "XL". */
export function sizeCode(label: string): string {
  const compact = label.toLowerCase().replace(/[–—]/g, "-").replace(/\s/g, "");
  const base = compact.endsWith("mj.")
    ? `${compact.slice(0, -3)}m`
    : compact.endsWith("god.")
      ? compact.slice(0, -4)
      : compact;
  return foldSearchText(base).replace(/ /g, "-").toUpperCase() || "V";
}

/** Unique SKU "BASPAM-BIJ-M"; a numeric suffix resolves collisions with `taken`. */
export function buildSku(
  parts: { productName: string; colorName: string; sizeLabel: string },
  taken: Iterable<string>,
  maxLength = 40,
): string {
  const base = [
    productCode(parts.productName),
    colorCode(parts.colorName),
    sizeCode(parts.sizeLabel),
  ].join("-");
  return uniqueSlug(base.slice(0, maxLength), taken, maxLength);
}
