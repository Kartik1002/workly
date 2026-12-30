import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // Ahead of UTC and with daylight saving, where naive date handling breaks.
    env: { TZ: "Europe/Stockholm" },
  },
});
