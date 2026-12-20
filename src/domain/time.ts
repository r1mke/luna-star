/**
 * Business time helpers. All business rules (weekday of a weekly discount,
 * calendar dates) are evaluated in the shop's time zone, Europe/Sarajevo,
 * independent of the server's TZ. DST is handled by Intl.
 */

export const BUSINESS_TIME_ZONE = "Europe/Sarajevo";

export const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** ISO weekday: 1 = Monday ... 7 = Sunday. */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface LocalDateTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: IsoWeekday;
}

const WEEKDAYS: Record<string, IsoWeekday> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

const formatter = new Intl.DateTimeFormat("en-US", {
  timeZone: BUSINESS_TIME_ZONE,
  weekday: "short",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function assertValidDate(date: Date): void {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new RangeError("Expected a valid Date");
  }
}

/** Wall-clock date/time in Europe/Sarajevo for the given instant. */
export function sarajevoDateTime(date: Date): LocalDateTime {
  assertValidDate(date);
  const parts: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    parts[part.type] = part.value;
  }
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    weekday: WEEKDAYS[parts.weekday],
  };
}

/** ISO weekday (1 = Monday ... 7 = Sunday) in Europe/Sarajevo. */
export function sarajevoWeekday(date: Date): IsoWeekday {
  return sarajevoDateTime(date).weekday;
}

/** Local calendar date in Europe/Sarajevo as `YYYY-MM-DD`. */
export function sarajevoDate(date: Date): string {
  const { year, month, day } = sarajevoDateTime(date);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Half-open interval check: `start <= now < end`; `null` bounds are open. */
export function isWithinWindow(now: Date, start: Date | null, end: Date | null): boolean {
  const t = now.getTime();
  if (start !== null && t < start.getTime()) return false;
  if (end !== null && t >= end.getTime()) return false;
  return true;
}
