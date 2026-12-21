/** Admin → Izvještaji: period from the URL, shared by the page and the CSV export. */
import { addDays, daysInRange } from "@/domain/day-range";
import { LIMITS } from "@/shared/limits";
import { z } from "@/shared/validation/messages";

import { adminHref, daySchema, urlParam, type RawSearchParams } from "./admin-common";

export const REPORT_KINDS = ["promet", "kategorije", "artikli", "povrati"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];
export const REPORT_KIND_LABELS: Record<ReportKind, string> = {
  promet: "Promet po periodu",
  kategorije: "Promet po kategorijama",
  artikli: "Najprodavaniji artikli",
  povrati: "Povrati i odbijene pošiljke",
};

export const REPORT_GROUPS = ["dan", "mjesec"] as const;
export type ReportGroup = (typeof REPORT_GROUPS)[number];

export type ReportQuery = { from: string; to: string; group: ReportGroup };

const DEFAULT_DAYS = 30;

/**
 * Period from `?od=&do=&grupisi=`; default: the last 30 days up to `today`
 * (a Sarajevo calendar day). Reversed bounds are swapped and very long
 * periods are cut to the last REPORT_DAYS_MAX days.
 */
export function parseReportQuery(params: RawSearchParams, today: string): ReportQuery {
  let to = urlParam(params, "do", daySchema) ?? today;
  let from = urlParam(params, "od", daySchema) ?? addDays(to, 1 - DEFAULT_DAYS);
  if (from > to) [from, to] = [to, from];
  if (daysInRange(from, to) > LIMITS.REPORT_DAYS_MAX)
    from = addDays(to, 1 - LIMITS.REPORT_DAYS_MAX);
  return { from, to, group: urlParam(params, "grupisi", z.enum(REPORT_GROUPS)) ?? "dan" };
}

export const reportKindSchema = z.enum(REPORT_KINDS);

export const reportExportHref = (kind: ReportKind, query: ReportQuery): string =>
  adminHref("/api/admin/izvjestaji", {
    vrsta: kind,
    od: query.from,
    do: query.to,
    grupisi: query.group,
  });
