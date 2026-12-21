import { connection, type NextRequest } from "next/server";

import { env } from "@/env";
import { isCronAuthorized } from "@/server/cron-auth";
import { expireReservations } from "@/server/exchanges/expire";
import { revalidateStock } from "@/server/orders/admin-action";

/**
 * Daily (vercel.json): puts replacements reserved for exchanges back on sale
 * when the customer's item did not arrive in time.
 */
export async function GET(request: NextRequest): Promise<Response> {
  await connection();
  const headers = { "Cache-Control": "no-store" };
  if (!isCronAuthorized(request.headers.get("authorization"), env.CRON_SECRET)) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  }
  const { expired, failed, productIds } = await expireReservations(new Date());
  revalidateStock(productIds);
  // A failure must show up as a failed cron run; the next run tries again.
  return Response.json({ expired, failed }, { status: failed > 0 ? 500 : 200, headers });
}
