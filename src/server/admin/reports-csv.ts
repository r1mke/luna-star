import "server-only";

import { EXCHANGE_REASON_LABELS, EXCHANGE_TYPE_LABELS } from "@/domain/types";
import { toCsv } from "@/shared/csv";
import type { ReportKind, ReportQuery } from "@/shared/schemas/admin-reports";

import {
  getBestSellers,
  getCategoryReport,
  getReturnsReport,
  getRevenueReport,
  type SalesRow,
} from "./reports";

const EXPORT_PRODUCTS_MAX = 5_000;

const salesCsv = (title: string, rows: readonly SalesRow[]) =>
  toCsv(
    [title, "Prodano (kom.)", "Vraćeno (kom.)", "Promet (KM)"],
    rows.map((r) => [r.name, r.sold, r.returned, { feninga: r.revenue }]),
  );

/** One report as CSV text. Contains no personal data. */
export async function reportCsv(kind: ReportKind, query: ReportQuery): Promise<string> {
  switch (kind) {
    case "promet": {
      const { rows, total } = await getRevenueReport(query);
      const cells = (r: typeof total) => [
        r.orders,
        { feninga: r.goods },
        { feninga: r.shipping },
        { feninga: r.refunds },
        { feninga: r.net },
      ];
      return toCsv(
        ["Period", "Narudžbi", "Artikli (KM)", "Dostava (KM)", "Povrati (KM)", "Ukupno (KM)"],
        [...rows.map((r) => [r.period, ...cells(r)]), ["Ukupno", ...cells(total)]],
      );
    }
    case "kategorije":
      return salesCsv("Kategorija", await getCategoryReport(query));
    case "artikli":
      return salesCsv("Artikal", await getBestSellers(query, EXPORT_PRODUCTS_MAX));
    case "povrati": {
      const report = await getReturnsReport(query);
      return toCsv(
        ["Vrsta", "Razlog", "Broj", "Komada", "Iznos (KM)"],
        [
          ...report.requests.map((r) => [
            EXCHANGE_TYPE_LABELS[r.type],
            EXCHANGE_REASON_LABELS[r.reason],
            r.count,
            r.units,
            { feninga: r.refunded },
          ]),
          [
            "Odbijena pošiljka",
            null,
            report.refused.count,
            null,
            { feninga: report.refused.total },
          ],
          [
            "Otkazana narudžba",
            null,
            report.cancelled.count,
            null,
            { feninga: report.cancelled.total },
          ],
        ],
      );
    }
  }
}
