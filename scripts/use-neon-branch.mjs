// Copies the connection strings and file storage keys of the checked-out Neon branch from the root .env.local, which the Neon CLI
// writes, to apps/server/.env, which the API reads. Run it after `neon checkout`.
import { readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

const target = "apps/server/.env";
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
  // The bucket's name comes from neon.ts. Each branch has its own files and keys.
  STORAGE_BUCKET: "attachments",
  AWS_ENDPOINT_URL_S3: required("AWS_ENDPOINT_URL_S3"),
  AWS_REGION: required("AWS_REGION"),
  AWS_ACCESS_KEY_ID: required("AWS_ACCESS_KEY_ID"),
  AWS_SECRET_ACCESS_KEY: required("AWS_SECRET_ACCESS_KEY"),
};

let content = readFileSync(target, "utf8");
for (const [name, value] of Object.entries(values)) {
  const line = `${name}="${value}"`;
  const existing = new RegExp(`^${name}=.*$`, "m");
  content = existing.test(content) ? content.replace(existing, () => line) : `${content.trimEnd()}\n${line}\n`;
}
writeFileSync(target, content);

console.log(`${target} now points to the Neon branch "${values.DATABASE_BRANCH}". Restart the API to use it.`);
