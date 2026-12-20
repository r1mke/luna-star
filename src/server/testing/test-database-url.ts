/**
 * Integration tests never run against the development database (they truncate
 * every table). They use TEST_DATABASE_URL, or DATABASE_URL with "_test"
 * appended to the database name (mavistar → mavistar_test).
 */
export function resolveTestDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string | undefined {
  if (env.TEST_DATABASE_URL) return env.TEST_DATABASE_URL;
  if (!env.DATABASE_URL) return undefined;
  const url = new URL(env.DATABASE_URL);
  const name = url.pathname.replace(/^\//, "");
  if (!name) return undefined;
  if (!name.endsWith("_test")) url.pathname = `/${name}_test`;
  return url.toString();
}
