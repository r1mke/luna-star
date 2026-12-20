import { connection } from "next/server";

import { db } from "@/server/db";

/**
 * Liveness + database check for CI smoke tests and uptime monitoring.
 * Never exposes error details.
 *
 * Note: with `cacheComponents` enabled the `dynamic = "force-dynamic"` segment
 * config is not supported; `await connection()` opts this handler into
 * request-time execution instead.
 */
export async function GET() {
  await connection();

  let dbStatus: "ok" | "error" = "ok";
  try {
    await db.$queryRaw`SELECT 1`;
  } catch {
    dbStatus = "error";
  }

  return Response.json(
    { status: "ok", db: dbStatus },
    { headers: { "Cache-Control": "no-store" } },
  );
}
