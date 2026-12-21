/**
 * Money typed by staff in KM ("10", "10,50", "10.50", "1.234,50", "39,90 KM")
 * → integer feninga, or null when it is not an unambiguous amount
 * ("1.234" could mean 1,234 or 1234).
 */
export function parseKM(input: string): number | null {
  const text = input.replace(/\s*KM\s*$/i, "").trim();
  const match =
    /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(text) ?? /^(\d{1,3}(?:\.\d{3})+),(\d{1,2})$/.exec(text);
  if (!match) return null;
  const km = Number(match[1]!.replaceAll(".", ""));
  const feninga = Number((match[2] ?? "").padEnd(2, "0"));
  const total = km * 100 + feninga;
  return Number.isSafeInteger(total) ? total : null;
}

/** Feninga → text for a form field: 1050 → "10,50". */
export function kmInputValue(feninga: number): string {
  return `${Math.floor(feninga / 100)},${String(feninga % 100).padStart(2, "0")}`;
}
