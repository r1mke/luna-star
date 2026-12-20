import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

const root = path.dirname(fileURLToPath(import.meta.url));

const shared = {
  resolve: {
    alias: {
      "@": path.join(root, "src"),
      // `server-only` throws outside React Server Components; tests run in plain Node.
      "server-only": path.join(root, "src/test/server-only-stub.ts"),
    },
  },
};

export default defineConfig({
  test: {
    projects: [
      {
        ...shared,
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.ts"],
          exclude: ["src/**/*.integration.test.ts", "node_modules/**"],
        },
      },
      {
        ...shared,
        test: {
          name: "integration",
          environment: "node",
          include: ["src/**/*.integration.test.ts"],
          // Integration tests use a separate database (<name>_test, created and
          // migrated by the global setup) because they truncate every table.
          globalSetup: ["src/server/testing/integration-global-setup.ts"],
          setupFiles: ["src/server/testing/integration-setup.ts"],
          testTimeout: 30_000,
          hookTimeout: 60_000,
          // Integration tests share one database; run files sequentially.
          fileParallelism: false,
        },
      },
    ],
  },
});
