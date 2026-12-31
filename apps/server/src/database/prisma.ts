// The connection to PostgreSQL. Used by the services, the start of the API and the scripts.

import { PrismaPg } from "@prisma/adapter-pg";

import { env } from "../config/env.js";
import { PrismaClient } from "../generated/prisma/client.js";

const adapter = new PrismaPg({
  connectionString: env.DATABASE_URL,
  // Without a limit, requests would hang when the database is unreachable.
  connectionTimeoutMillis: 10_000,
});

/** One client, and so one connection pool, for the whole process. */
export const prisma = new PrismaClient({
  adapter,
  // Password hashes are returned only by queries that select them by name.
  omit: { user: { passwordHash: true } },
});

/** What a query needs: the client itself, or the transaction it should be part of. */
export type Db = Omit<typeof prisma, "$connect" | "$disconnect" | "$extends" | "$on" | "$transaction">;
