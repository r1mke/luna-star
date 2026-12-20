import { connection } from "next/server";

import { db } from "@/server/db";

/**
 * Liveness + database check for CI smoke tests and uptime monitoring.
 * Never exposes error details. Responds 503 when the database is down.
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

  // 503 when the database is unreachable so uptime monitors and smoke tests fail loudly.
  return Response.json(
    { status: dbStatus === "ok" ? "ok" : "degraded", db: dbStatus },
    { status: dbStatus === "ok" ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
