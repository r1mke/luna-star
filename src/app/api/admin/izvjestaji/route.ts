import type { NextRequest } from "next/server";

import { sarajevoDate } from "@/domain/time";
import { reportCsv } from "@/server/admin/reports-csv";
import { getCurrentUser } from "@/server/auth/guards";
import { hasAdminAccess } from "@/server/auth/policy";
import { parseReportQuery, reportKindSchema } from "@/shared/schemas/admin-reports";

/**
 * CSV export of a report (`?vrsta=promet&od=…&do=…`). It lives under /api, not
 * /admin, so that the proxy does not turn 401 into a redirect to the login page.
 */
export async function GET(request: NextRequest): Promise<Response> {
  const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
  const user = await getCurrentUser();
  if (!user) return new Response("Prijavite se.", { status: 401, headers });
  if (!hasAdminAccess(user.role)) return new Response("Nemate pristup.", { status: 403, headers });

  const params = Object.fromEntries(request.nextUrl.searchParams);
  const kind = reportKindSchema.safeParse(params.vrsta);
  if (!kind.success) return new Response("Nepoznat izvještaj.", { status: 400, headers });

  const query = parseReportQuery(params, sarajevoDate(new Date()));
  return new Response(await reportCsv(kind.data, query), {
    headers: {
      ...headers,
      "Content-Type": "text/csv; charset=utf-8",
      // ASCII only: every part is validated above.
      "Content-Disposition": `attachment; filename="${kind.data}-${query.from}-${query.to}.csv"`,
    },
  });
}
