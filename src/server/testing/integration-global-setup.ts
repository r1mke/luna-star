/**
 * Vitest globalSetup for the "integration" project: creates the test database
 * if it does not exist and applies all migrations to it. When Postgres is not
 * reachable the tests skip themselves (see isDatabaseReachable).
 */
import { execFileSync } from "node:child_process";

import "dotenv/config";
import { Client } from "pg";

import { resolveTestDatabaseUrl } from "./test-database-url";

export default async function setup(): Promise<void> {
  const testUrl = resolveTestDatabaseUrl();
  if (!testUrl) return;

  const url = new URL(testUrl);
  const dbName = decodeURIComponent(url.pathname.replace(/^\//, ""));
  const adminUrl = new URL(testUrl);
  adminUrl.pathname = "/postgres";

  const admin = new Client({ connectionString: adminUrl.toString() });
  try {
    await admin.connect();
  } catch {
    console.warn("[integration] Postgres not reachable – DB tests will be skipped.");
    return;
  }
  try {
    const { rowCount } = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [
      dbName,
    ]);
    if (!rowCount) await admin.query(`CREATE DATABASE "${dbName.replace(/"/g, '""')}"`);
  } finally {
    await admin.end();
  }

  execFileSync(process.platform === "win32" ? "npx.cmd" : "npx", ["prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: testUrl },
    stdio: "pipe",
    shell: process.platform === "win32",
  });
}
