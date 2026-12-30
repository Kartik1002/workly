// Copies the connection strings of the checked-out Neon branch from the root .env.local, which the Neon CLI
// writes, to apps/api/.env, which the API reads. Run it after `neon checkout`.
import { readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

const target = "apps/api/.env";
const neon = parseEnv(readFileSync(".env.local", "utf8"));

function required(name) {
  if (!neon[name]) throw new Error(`${name} is missing from .env.local. Run "neon checkout <branch>" first.`);
  return neon[name];
}

function connectionString(name) {
  const url = new URL(required(name));
  url.searchParams.set("sslmode", "verify-full");
  return url.toString();
}

const values = {
  DATABASE_BRANCH: required("NEON_BRANCH"),
  DATABASE_URL: connectionString("DATABASE_URL"),
  DIRECT_URL: connectionString("DATABASE_URL_UNPOOLED"),
};

let content = readFileSync(target, "utf8");
for (const [name, value] of Object.entries(values)) {
  const line = `${name}="${value}"`;
  const existing = new RegExp(`^${name}=.*$`, "m");
  content = existing.test(content) ? content.replace(existing, () => line) : `${content.trimEnd()}\n${line}\n`;
}
writeFileSync(target, content);

console.log(`${target} now points to the Neon branch "${values.DATABASE_BRANCH}". Restart the API to use it.`);
