/** Date display in the shop's time zone (Europe/Sarajevo), Bosnian style. */
import { sarajevoDateTime } from "@/domain/time";

const two = (n: number) => String(n).padStart(2, "0");

/** "5. 1. 2027." */
export function formatDate(date: Date): string {
  const { day, month, year } = sarajevoDateTime(date);
  return `${day}. ${month}. ${year}.`;
}

/** "5. 1. 2027. u 09:05" */
export function formatDateTime(date: Date): string {
  const { hour, minute } = sarajevoDateTime(date);
  return `${formatDate(date)} u ${two(hour)}:${two(minute)}`;
}
