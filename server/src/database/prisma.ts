// The connection to PostgreSQL. Used by the services, the start of the API and the scripts.

import { PrismaPg } from "@prisma/adapter-pg";
import { attachDatabasePool } from "@vercel/functions/db-connections";
import { Pool } from "pg";

import { env } from "../config/env.js";
import { PrismaClient } from "../generated/prisma/client.js";

const pool = new Pool({
  connectionString: env.DATABASE_URL,
  // Without a limit, requests would hang when the database is unreachable.
  connectionTimeoutMillis: 10_000,
});
// Vercel pauses an idle function, which would leave dead connections behind. This closes them first, and does nothing elsewhere.
attachDatabasePool(pool);

const adapter = new PrismaPg(pool, { disposeExternalPool: true });

/** One client, and so one connection pool, for the whole process. */
export const prisma = new PrismaClient({
  adapter,
  // Password hashes are returned only by queries that select them by name.
  omit: { user: { passwordHash: true } },
});

/** What a query needs: the client itself, or the transaction it should be part of. */
export type Db = Omit<typeof prisma, "$connect" | "$disconnect" | "$extends" | "$on" | "$transaction">;
