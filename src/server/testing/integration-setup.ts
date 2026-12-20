/** Runs in every integration test worker before the tests: point Prisma at the test database. */
import "dotenv/config";

import { resolveTestDatabaseUrl } from "./test-database-url";

const testUrl = resolveTestDatabaseUrl();
if (testUrl) process.env.DATABASE_URL = testUrl;
