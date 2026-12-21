import "server-only";

import { isDomainError } from "@/domain/errors";
import { db } from "@/server/db";
import { OutOfStockError, type Tx } from "@/server/stock";

/** Result of an admin service: the value, or a stable code with a Bosnian message. */
export type AdminResult<T> = { ok: true; value: T } | { ok: false; code: string; message: string };

export const ADMIN_MESSAGES = {
  NOT_FOUND: "Zapis nije pronađen.",
  STALE: "Neko je u međuvremenu promijenio ovaj zapis. Provjerite novo stanje pa pokušajte ponovo.",
  INVALID_TRANSITION: "Ova promjena statusa nije dozvoljena.",
  TRACKING_REQUIRED: "Unesite kurirsku službu i broj pošiljke.",
  REASON_REQUIRED: "Unesite razlog otkazivanja.",
  NOTHING_SELECTED: "Unesite količinu za barem jedan artikal.",
  UNKNOWN_ORDER_ITEM: "Artikal ne pripada ovoj narudžbi.",
  UNKNOWN_ITEM: "Artikal ne pripada ovom zahtjevu.",
  DUPLICATE_ITEM: "Isti artikal je naveden dva puta.",
  QUANTITY_EXCEEDED: "Količina je veća od količine koja se još može vratiti.",
  INVALID_QUANTITY: "Neispravna količina.",
  SHIPPING_ALREADY_REFUNDED: "Dostava je za ovu narudžbu već vraćena.",
  REJECTION_MESSAGE_REQUIRED: "Kod odbijanja je poruka kupcu obavezna.",
  REPLACEMENT_MISSING: "Odaberite novi artikal za zamjenu.",
  WRONG_PRODUCT: "Zamjena može biti samo druga veličina ili boja istog artikla.",
  CONDITION_MISSING: "Odaberite stanje robe za svaki artikal.",
  OUT_OF_STOCK: "Nema dovoljno na stanju za odabranu zamjenu. Odaberite drugu veličinu ili boju.",
  FORBIDDEN_SELF: "Ne možete mijenjati vlastiti nalog.",
  FORBIDDEN_ADMIN: "Naloge osoblja može mijenjati samo vlasnik.",
  ERROR: "Promjena nije spremljena. Pokušajte ponovo.",
} as const;

export type AdminErrorCode = keyof typeof ADMIN_MESSAGES;

/** Thrown inside the transaction: rolls everything back and becomes a failed result. */
export class AdminAbort extends Error {
  constructor(readonly code: AdminErrorCode) {
    super(code);
    this.name = "AdminAbort";
  }
}

export const adminFailure = (code: AdminErrorCode) =>
  ({ ok: false, code, message: ADMIN_MESSAGES[code] }) as const;

/**
 * Runs an admin change in one transaction and maps expected errors to
 * messages. Unexpected errors are logged by type only (inputs contain
 * personal data).
 */
export async function adminTransaction<T>(
  label: string,
  run: (tx: Tx) => Promise<T>,
): Promise<AdminResult<T>> {
  try {
    const value = await db.$transaction(run, { maxWait: 10_000, timeout: 20_000 });
    return { ok: true, value };
  } catch (error) {
    if (error instanceof AdminAbort) return adminFailure(error.code);
    if (error instanceof OutOfStockError) return adminFailure("OUT_OF_STOCK");
    if (isDomainError(error) && error.code in ADMIN_MESSAGES) {
      return adminFailure(error.code as AdminErrorCode);
    }
    console.error(`${label} failed:`, error instanceof Error ? error.name : typeof error);
    return adminFailure("ERROR");
  }
}
