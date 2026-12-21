/**
 * Conversion between instants and the shop's wall clock (Europe/Sarajevo) in
 * the `<input type="datetime-local">` format `YYYY-MM-DDTHH:mm`.
 */
import { MS_PER_DAY, sarajevoDateTime } from "./time";

const LOCAL_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::00(?:\.0+)?)?$/;

const pad = (n: number, length = 2) => String(n).padStart(length, "0");

/** Sarajevo wall-clock value of an instant for a datetime-local input. */
export function toSarajevoLocal(date: Date): string {
  const d = sarajevoDateTime(date);
  return `${pad(d.year, 4)}-${pad(d.month)}-${pad(d.day)}T${pad(d.hour)}:${pad(d.minute)}`;
}

/** Sarajevo offset from UTC in ms at an instant (whole minutes). */
function offsetAt(ms: number): number {
  const d = sarajevoDateTime(new Date(ms));
  return Date.UTC(d.year, d.month - 1, d.day, d.hour, d.minute) - Math.floor(ms / 60_000) * 60_000;
}

/**
 * Instant of a Sarajevo wall-clock value, or null when it is not a real date.
 * DST: a time skipped in spring moves one hour forward; a time that occurs
 * twice in autumn means the first occurrence.
 */
export function fromSarajevoLocal(value: string): Date | null {
  const match = LOCAL_PATTERN.exec(value);
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1, 6).map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  const check = new Date(wall);
  if (
    year < 2000 ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day ||
    check.getUTCHours() !== hour ||
    check.getUTCMinutes() !== minute
  ) {
    return null;
  }
  // The offset is one of the two in effect around the date; the larger (summer) one is earlier.
  const offsets = [offsetAt(wall - MS_PER_DAY), offsetAt(wall + MS_PER_DAY)].sort((a, b) => b - a);
  for (const offset of offsets) {
    if (offsetAt(wall - offset) === offset) return new Date(wall - offset);
  }
  // Skipped hour: the offset before the change lands one hour later on the clock.
  return new Date(wall - Math.min(...offsets));
}
