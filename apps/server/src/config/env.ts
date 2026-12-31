// Reads and checks every environment variable at the start. The rest of the code uses `env`, never process.env.

import { z } from "zod";

/** An empty line in .env means "not set". */
const optional = <Schema extends z.ZodType>(schema: Schema) => z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

const origin = z.url({ protocol: /^https?$/ }).refine((value) => new URL(value).origin === value, {
  error: "must be an origin such as http://localhost:4000, without a path or trailing slash",
});

const envFields = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  // Reverse proxies in front of the API. Too high a number lets clients fake their address.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  CORS_ORIGINS: z
    .string()
    .transform((value) => value.split(",").map((origin) => origin.trim()))
    // An origin has no path or trailing slash; browsers send it exactly like this.
    .refine((origins) => origins.every((origin) => URL.canParse(origin) && new URL(origin).origin === origin), {
      error: "must be comma-separated origins such as http://localhost:3000, without a trailing slash",
    }),
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: "must be a postgresql:// connection string",
  }),
  // How often this server looks for due and overdue work. 0 leaves it to `npm run reminders:send`.
  REMINDER_INTERVAL_MINUTES: z.coerce.number().int().min(0).max(1440).default(60),
  // How often this server removes expired tasks from the trash. 0 leaves it to `npm run trash:clean`.
  TRASH_CLEANUP_INTERVAL_MINUTES: z.coerce.number().int().min(0).max(1440).default(60),
  // Attachments: any S3-compatible storage. Without these the API runs, and uploads answer 503.
  STORAGE_BUCKET: optional(z.string()),
  AWS_ENDPOINT_URL_S3: optional(z.url({ protocol: /^https?$/ })),
  AWS_REGION: optional(z.string()),
  AWS_ACCESS_KEY_ID: optional(z.string()),
  AWS_SECRET_ACCESS_KEY: optional(z.string()),
  // Addresses of both applications as people see them. Never taken from a request, whose Host header can be forged.
  API_ORIGIN: optional(origin),
  WEB_ORIGIN: optional(origin),
  // Sign-in with Google and GitHub. A provider without credentials is not offered.
  GOOGLE_CLIENT_ID: optional(z.string()),
  GOOGLE_CLIENT_SECRET: optional(z.string()),
  GITHUB_CLIENT_ID: optional(z.string()),
  GITHUB_CLIENT_SECRET: optional(z.string()),
});

const envSchema = envFields
  .superRefine((env, context) => {
    const report = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });
    for (const provider of ["GOOGLE", "GITHUB"] as const) {
      const [id, secret] = [env[`${provider}_CLIENT_ID`], env[`${provider}_CLIENT_SECRET`]];
      if (!id && secret) report(`${provider}_CLIENT_ID`, `is missing, but ${provider}_CLIENT_SECRET is set`);
      if (id && !secret) report(`${provider}_CLIENT_SECRET`, `is missing, but ${provider}_CLIENT_ID is set`);
    }
    if (env.WEB_ORIGIN && !env.CORS_ORIGINS.includes(env.WEB_ORIGIN)) report("WEB_ORIGIN", "must be one of CORS_ORIGINS");
    // Without it, the provider would send people back to their own computer.
    const usesOAuth = Boolean(env.GOOGLE_CLIENT_ID ?? env.GITHUB_CLIENT_ID);
    if (env.NODE_ENV === "production" && usesOAuth && !env.API_ORIGIN) {
      report("API_ORIGIN", "is required in production for sign-in with Google or GitHub");
    }
  })
  .transform((env) => ({
    ...env,
    API_ORIGIN: env.API_ORIGIN ?? `http://localhost:${env.PORT}`,
    WEB_ORIGIN: env.WEB_ORIGIN ?? env.CORS_ORIGINS[0] ?? "http://localhost:3000",
  }));

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    // Report variable names and reasons only, so secret values never reach the logs.
    const problems = result.error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Invalid environment configuration:\n${problems.join("\n")}\nSee apps/server/.env.example.`);
  }

  return result.data;
}

export const env = parseEnv(process.env);
