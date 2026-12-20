/**
 * Display formatting shared by client and server.
 *
 * MONEY CONVENTION: every amount in this codebase (DB columns, domain logic,
 * API payloads) is an INTEGER number of feninga (1 KM = 100 feninga).
 * Never use floating-point KM values; convert to KM only for display, here.
 */

const KM_SUFFIX = " KM"; // plain space; UI wraps prices in `whitespace-nowrap`

/**
 * Formats an integer amount of feninga as Bosnian currency text.
 *
 * @example formatKM(3990)   // "39,90 KM"
 * @example formatKM(123450) // "1.234,50 KM"
 */
export function formatKM(amountInFeninga: number): string {
  if (!Number.isSafeInteger(amountInFeninga)) {
    throw new RangeError(`formatKM expects an integer amount of feninga, got ${amountInFeninga}`);
  }
  const sign = amountInFeninga < 0 ? "-" : "";
  const abs = Math.abs(amountInFeninga);
  const km = Math.floor(abs / 100).toString();
  const feninga = (abs % 100).toString().padStart(2, "0");
  const kmWithThousands = km.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}${kmWithThousands},${feninga}${KM_SUFFIX}`;
}
