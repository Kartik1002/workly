// Is the process running, and does the database answer?

import { ERROR_CODES, type Health, type Readiness } from "@workly/shared";

import { prisma } from "../database/prisma.js";
import { AppError } from "../utils/app-error.js";

export function getHealth(): Health {
  return { status: "ok", uptimeSeconds: Math.floor(process.uptime()) };
}

export async function getReadiness(): Promise<Readiness> {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (cause) {
    throw new AppError(503, ERROR_CODES.DATABASE_UNAVAILABLE, "The database is unavailable.", { cause });
  }

  return { status: "ok", database: "connected" };
}
