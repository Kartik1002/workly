// Unit test settings for the web app. These tests run without a browser and without the API.

import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  // The same alias as in tsconfig.json.
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/**/*.test.ts"],
    // Ahead of UTC and with daylight saving, where naive date handling breaks.
    env: { TZ: "Europe/Stockholm", NEXT_PUBLIC_API_URL: "http://localhost:4000" },
  },
});
