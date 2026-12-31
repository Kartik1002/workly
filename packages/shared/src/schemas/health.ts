// Answers of the health checks.

import { z } from "zod";

/** Liveness: the API process is running. */
export const healthSchema = z.object({
  status: z.literal("ok"),
  uptimeSeconds: z.number().nonnegative(),
});

/** Readiness: the API can also reach its database. */
export const readinessSchema = z.object({
  status: z.literal("ok"),
  database: z.literal("connected"),
});

export type Health = z.infer<typeof healthSchema>;
export type Readiness = z.infer<typeof readinessSchema>;
