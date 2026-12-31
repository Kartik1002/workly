import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";

import { defineConfig } from "prisma/config";

if (existsSync(".env")) {
  loadEnvFile(".env");
}

// Migrations need a direct connection: Neon's pooler does not support every session-level feature
// they rely on. The URL is optional here so `prisma generate` works without credentials, as in CI.
const directUrl = process.env.DIRECT_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  ...(directUrl ? { datasource: { url: directUrl } } : {}),
});
