// Unit tests: fast, without a database. Run with `npm test`.

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    env: {
      NODE_ENV: "test",
      LOG_LEVEL: "silent",
      CORS_ORIGINS: "http://localhost:3000",
      // Never contacted: tests replace the database module.
      DATABASE_URL: "postgresql://test:test@localhost:1/test",
    },
  },
});
