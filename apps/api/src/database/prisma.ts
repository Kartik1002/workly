import { PrismaPg } from "@prisma/adapter-pg";

import { env } from "../config/env.js";
import { PrismaClient } from "../generated/prisma/client.js";

const adapter = new PrismaPg({
  connectionString: env.DATABASE_URL,
  // Without a limit, requests would hang when the database is unreachable.
  connectionTimeoutMillis: 10_000,
});

/** One client, and so one connection pool, for the whole process. */
export const prisma = new PrismaClient({ adapter });
