// Helpers for the database: recognising duplicates, and safe text searches.

import { Prisma } from "../generated/prisma/client.js";

export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/** For "contains" searches: `%` and `_` are wildcards in SQL, and people expect them to match themselves. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&");
}
