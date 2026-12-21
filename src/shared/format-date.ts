/** Dates as shown in Bosnia, always in the shop's time zone: "21.12.2026. 14:05". */
import { sarajevoDateTime } from "@/domain/time";

const pad = (n: number) => String(n).padStart(2, "0");

export function formatDate(date: Date): string {
  const { day, month, year } = sarajevoDateTime(date);
  return `${pad(day)}.${pad(month)}.${year}.`;
}

export function formatDateTime(date: Date): string {
  const { hour, minute } = sarajevoDateTime(date);
  return `${formatDate(date)} ${pad(hour)}:${pad(minute)}`;
}

/** "2026-12-21" → "21.12.2026.", "2026-12" → "12.2026." */
export function formatDay(day: string): string {
  return `${day.split("-").reverse().join(".")}.`;
}
