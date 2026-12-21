/**
 * Calendar days of the shop (Europe/Sarajevo) as UTC instants, for date
 * filters and reports. Days are `YYYY-MM-DD` strings; ranges are half-open.
 */
import { DomainError } from "./errors";
import { MS_PER_DAY, sarajevoDateTime } from "./time";

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Whether `day` is a real calendar day in `YYYY-MM-DD` form, 2000–2100. */
export function isCalendarDay(day: string): boolean {
  const match = DAY_PATTERN.exec(day);
  if (!match) return false;
  const year = Number(match[1]);
  if (year < 2000 || year > 2100) return false;
  const date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

function assertDay(day: string): void {
  if (!isCalendarDay(day)) throw new DomainError("INVALID_DAY", `not a calendar day: ${day}`);
}

/** Calendar arithmetic: addDays("2026-02-28", 1) → "2026-03-01". */
export function addDays(day: string, days: number): string {
  assertDay(day);
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Days from `from` to `to`, both included; 0 or negative when reversed. */
export function daysInRange(from: string, to: string): number {
  assertDay(from);
  assertDay(to);
  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / MS_PER_DAY + 1;
}

/** Sarajevo wall clock minus UTC at `instant`, in ms (+1 h or +2 h). */
function offsetAt(instant: number): number {
  const local = sarajevoDateTime(new Date(instant));
  const wall = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute);
  return wall - Math.floor(instant / 60_000) * 60_000;
}

/** Instant at which `day` starts (00:00) in Sarajevo; DST changes happen later in the night. */
export function sarajevoDayStart(day: string): Date {
  assertDay(day);
  const wall = Date.parse(`${day}T00:00:00Z`);
  // First guess with the offset at UTC midnight, then the offset at the guess itself.
  const guess = wall - offsetAt(wall);
  return new Date(wall - offsetAt(guess));
}

/** Instants covering the days `from`–`to` (both included): `gte <= t < lt`. */
export function sarajevoDayRange(from: string, to: string): { gte: Date; lt: Date } {
  if (daysInRange(from, to) < 1) throw new DomainError("INVALID_RANGE", "`from` is after `to`");
  return { gte: sarajevoDayStart(from), lt: sarajevoDayStart(addDays(to, 1)) };
}
