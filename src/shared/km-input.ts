/** Prices typed by the admin in KM ↔ integer feninga. Never uses floating-point money. */

/** "39,90" | "39.90" | "39" | "1.234,50" → feninga; null when it is not a price. */
export function parseKM(input: string): number | null {
  const text = input.replace(/\s|KM/gi, "");
  // Comma = decimals, dots = thousands (Bosnian); a dot with 1–2 digits is also a decimal point.
  const match =
    /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(text) ?? /^(\d+)\.(\d{1,2})$/.exec(text);
  if (!match) return null;
  const whole = match[1]!.replace(/\./g, "");
  const fraction = (match[2] ?? "").padEnd(2, "0");
  const feninga = Number(whole) * 100 + Number(fraction);
  return Number.isSafeInteger(feninga) ? feninga : null;
}

/** 3990 → "39,90" (value of a price input). */
export function toKMInput(feninga: number): string {
  return `${Math.floor(feninga / 100)},${String(feninga % 100).padStart(2, "0")}`;
}
