// Reads and checks every environment variable at the start. The rest of the code uses `env`, never process.env.

import { z } from "zod";

/** An empty line in .env means "not set". */
const optional = <Schema extends z.ZodType>(schema: Schema) => z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

const origin = z.url({ protocol: /^https?$/ }).refine((value) => new URL(value).origin === value, {
  error: "must be an origin such as http://localhost:4000, without a path or trailing slash",
});

/** Encrypted from the first byte. The other known ports start in plain text and upgrade before anything is sent. */
const IMPLICIT_TLS_PORTS = [465, 2465];
const KNOWN_SMTP_PORTS = [...IMPLICIT_TLS_PORTS, 25, 587, 2587];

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
  // Lets the host's scheduler start the jobs over HTTP. Without it, nobody can.
  CRON_SECRET: optional(z.string().min(16)),
  // Attachments: any S3-compatible storage. Without these the API runs, and uploads answer 503.
  STORAGE_BUCKET: optional(z.string()),
  AWS_ENDPOINT_URL_S3: optional(z.url({ protocol: /^https?$/ })),
  AWS_REGION: optional(z.string()),
  AWS_ACCESS_KEY_ID: optional(z.string()),
  AWS_SECRET_ACCESS_KEY: optional(z.string()),
  // Addresses of both applications as people see them. Never taken from a request, whose Host header can be forged.
  API_ORIGIN: optional(origin),
  WEB_ORIGIN: optional(origin),
  // Outgoing email, through any SMTP server. Without a host, development prints messages and production sends none.
  SMTP_HOST: optional(z.string()),
  SMTP_PORT: z.preprocess((value) => (value === "" ? undefined : value), z.coerce.number().int().min(1).max(65535).default(465)),
  // Whether the connection is encrypted from the first byte. Left out, the port decides.
  SMTP_SECURE: optional(z.enum(["true", "false"])),
  SMTP_USER: optional(z.string()),
  SMTP_PASSWORD: optional(z.string()),
  // Sender, such as: Workly <no-reply@example.com>
  EMAIL_FROM: optional(z.string().regex(/^[^<>\r\n]*<?[^\s<>@]+@[^\s<>@]+>?$/, "must be an address, or a name and an address: Workly <no-reply@example.com>")),
  // Whether strangers can register a company. It also needs email.
  COMPANY_SIGN_UP: z.preprocess((value) => (value === "" ? undefined : value), z.enum(["on", "off"]).default("on")),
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
    if (env.SMTP_HOST && !env.EMAIL_FROM) report("EMAIL_FROM", "is missing, but SMTP_HOST is set");
    if (env.SMTP_SECURE && (env.SMTP_SECURE === "true") !== IMPLICIT_TLS_PORTS.includes(env.SMTP_PORT) && KNOWN_SMTP_PORTS.includes(env.SMTP_PORT)) {
      report("SMTP_SECURE", `does not fit port ${env.SMTP_PORT}: use true with 465 or 2465, and false with 25, 587 or 2587`);
    }
    // Links in messages let people into accounts, so they must not travel unencrypted.
    const webOrigin = env.WEB_ORIGIN ?? env.CORS_ORIGINS[0];
    if (env.NODE_ENV === "production" && env.SMTP_HOST && webOrigin?.startsWith("http:") && new URL(webOrigin).hostname !== "localhost") {
      report("WEB_ORIGIN", "must start with https:// in production, because it is used for links in emails");
    }
    if (env.SMTP_USER && !env.SMTP_PASSWORD) report("SMTP_PASSWORD", "is missing, but SMTP_USER is set");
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
    SMTP_SECURE: env.SMTP_SECURE ? env.SMTP_SECURE === "true" : IMPLICIT_TLS_PORTS.includes(env.SMTP_PORT),
  }));

export type Env = z.infer<typeof envSchema>;

/**
 * What Vercel already knows, so that nobody has to type it. Both applications share one address there, and Vercel itself
 * replaces the header with the visitor's address. Variables that are set by hand win.
 *
 * A deployment answers at the project's main address, at one for its branch and at one of its own. All three are this
 * application, so pages from each may change data. The main address comes first, because links point there.
 */
function withHostDefaults(source: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  if (source.VERCEL !== "1") return source;
  const address = source.VERCEL_PROJECT_PRODUCTION_URL;
  const ownAddresses = [address, source.VERCEL_BRANCH_URL, source.VERCEL_URL].filter(Boolean).map((host) => `https://${host}`);
  const defaults = {
    NODE_ENV: "production",
    TRUST_PROXY_HOPS: "1",
    ...(ownAddresses.length > 0 ? { CORS_ORIGINS: [...new Set(ownAddresses)].join(",") } : {}),
    ...(address ? { API_ORIGIN: `https://${address}` } : {}),
  } as const;
  const setByHand = Object.fromEntries(Object.entries(source).filter(([, value]) => value));
  return { ...defaults, ...setByHand };
}

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(withHostDefaults(source));

  if (!result.success) {
    // Report variable names and reasons only, so secret values never reach the logs.
    const problems = result.error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Invalid environment configuration:\n${problems.join("\n")}\nSee server/.env.example.`);
  }

  return result.data;
}

export const env = parseEnv(process.env);
