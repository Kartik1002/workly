// Settings of the tests against a real database.

import { loadEnvFile } from "node:process";

import { defineConfig } from "vitest/config";

loadEnvFile(".env");

/** Tests that need a real development database. Run with `npm run test:db`; not part of `npm test`. */
export default defineConfig({
  test: {
    include: ["tests/database/**/*.db-test.ts"],
    // Files share one database.
    fileParallelism: false,
    env: { NODE_ENV: "test", LOG_LEVEL: "silent" },
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
