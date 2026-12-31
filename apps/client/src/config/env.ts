import { z } from "zod";

const envSchema = z.object({
  NEXT_PUBLIC_API_URL: z.url({ protocol: /^https?$/ }),
});

// Next.js replaces `process.env.NAME` at build time, so each variable must be written out in full.
const result = envSchema.safeParse({
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
});

if (!result.success) {
  throw new Error("NEXT_PUBLIC_API_URL must be an http(s) URL. See apps/client/.env.example.");
}

export const env = result.data;
