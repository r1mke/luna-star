/**
 * Product page selection rules (pure): which color is selected, which sizes
 * are offered for it, which variant a (color, size) pair resolves to and how
 * many pieces may be added to the cart. Shared by the server (initial render
 * from `?boja=`) and the client (interactive selection).
 */

/** "Bez veličine" products have exactly one size with this label. */
export const ONE_SIZE_LABEL = "UNI";

/** Turns a color name into its URL value: "Kraljevsko plava" → "kraljevsko-plava", "Rđasta" → "rdjasta". */
export function colorSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/đ/g, "dj")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export interface SelectableColor {
  id: string;
  slug: string;
}

/** Color from the `?boja=` value; unknown or missing values fall back to the first color. */
export function resolveColor<T extends SelectableColor>(
  colors: readonly T[],
  slug: string | null | undefined,
): T | null {
  if (colors.length === 0) return null;
  return colors.find((c) => c.slug === slug) ?? colors[0];
}

export interface SelectableVariant {
  id: string;
  colorId: string;
  sizeLabel: string;
  /** Size position within its size system (display order). */
  sizePosition: number;
  stock: number;
}

export type SizeAvailability = "AVAILABLE" | "LOW" | "SOLD_OUT";

export interface SizeOption {
  label: string;
  variantId: string;
  stock: number;
  availability: SizeAvailability;
}

/** Sizes offered for a color, in size order, with their stock state. */
export function sizeOptions(
  variants: readonly SelectableVariant[],
  colorId: string,
  lowStockThreshold: number,
): SizeOption[] {
  return variants
    .filter((v) => v.colorId === colorId)
    .sort((a, b) => a.sizePosition - b.sizePosition)
    .map((v) => ({
      label: v.sizeLabel,
      variantId: v.id,
      stock: Math.max(0, v.stock),
      availability: v.stock <= 0 ? "SOLD_OUT" : v.stock <= lowStockThreshold ? "LOW" : "AVAILABLE",
    }));
}

/** True when the product has no real size choice (only the one-size "UNI"). */
export function isOneSize(options: readonly { label: string }[]): boolean {
  return options.length === 1 && options[0].label === ONE_SIZE_LABEL;
}

/**
 * The size that stays selected after a color change: the same label if it is
 * still in stock for the new color, otherwise none (the customer picks again).
 * One-size products select their only size automatically when it is in stock.
 */
export function carrySize(options: readonly SizeOption[], label: string | null): string | null {
  if (isOneSize(options)) return options[0].stock > 0 ? options[0].label : null;
  if (label === null) return null;
  const match = options.find((o) => o.label === label);
  return match && match.stock > 0 ? match.label : null;
}

/** Highest quantity that may be added: min(stock, max per line); 0 when sold out. */
export function maxQuantity(stock: number, quantityMax: number): number {
  return Math.max(0, Math.min(Math.floor(stock), quantityMax));
}

/** Clamps a requested quantity into 1..max (0 when nothing can be added). */
export function clampQuantity(requested: number, max: number): number {
  if (max <= 0) return 0;
  if (!Number.isFinite(requested)) return 1;
  return Math.min(Math.max(Math.trunc(requested), 1), max);
}
