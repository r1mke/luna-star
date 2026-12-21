import { toSarajevoLocal } from "@/domain/local-time";

/** "24.12.2026. u 08:30" in Sarajevo time. */
export function formatLocalDateTime(date: Date): string {
  const [day, time] = toSarajevoLocal(date).split("T") as [string, string];
  const [y, m, d] = day.split("-") as [string, string, string];
  return `${Number(d)}.${Number(m)}.${y}. u ${time}`;
}

export function formatPeriod(startsAt: Date | null, endsAt: Date | null): string {
  if (!startsAt && !endsAt) return "bez vremenskog ograničenja";
  return [
    startsAt && `od ${formatLocalDateTime(startsAt)}`,
    endsAt && `do ${formatLocalDateTime(endsAt)}`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** Value of a datetime-local input. */
export const periodInput = (date: Date | null) => (date ? toSarajevoLocal(date) : "");
