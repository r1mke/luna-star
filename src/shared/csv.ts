/**
 * CSV for Excel with Bosnian regional settings: `;` separator, decimal comma,
 * CRLF lines and a UTF-8 BOM so č ć š ž đ open correctly.
 */
export type CsvCell = string | number | { feninga: number } | null;

const SEPARATOR = ";";
export const UTF8_BOM = "\uFEFF";

/**
 * Text whose first visible character is = + - @ (also full-width) is executed
 * as a formula by Excel; a leading apostrophe turns it into plain text.
 */
const FORMULA_START = /^(?:\s*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]|[\t\r\n])/;

function cellText(cell: CsvCell): string {
  if (cell === null) return "";
  // Numbers come from our own calculations, so a leading minus is safe.
  if (typeof cell === "number") return String(cell).replace(".", ",");
  if (typeof cell === "object") {
    const sign = cell.feninga < 0 ? "-" : "";
    const abs = Math.abs(cell.feninga);
    return `${sign}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, "0")}`;
  }
  const safe = FORMULA_START.test(cell) ? `'${cell}` : cell;
  return /[";\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function toCsv(header: readonly string[], rows: readonly (readonly CsvCell[])[]): string {
  const lines = [header, ...rows].map((row) => row.map(cellText).join(SEPARATOR));
  return `${UTF8_BOM}${lines.join("\r\n")}\r\n`;
}
