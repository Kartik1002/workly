// Checks the public settings at build time. Everything here is visible in the browser, so it never holds a secret.

import { z } from "zod";

const apiUrl = z.url({ protocol: /^https?$/ });

const envSchema = z.object({
  // Left out when the API has the same address as the pages, as on Vercel. In development it always has its own.
  NEXT_PUBLIC_API_URL: process.env.NODE_ENV === "development" ? apiUrl : apiUrl.optional(),
});

// Next.js replaces `process.env.NAME` at build time, so each variable must be written out in full.
const result = envSchema.safeParse({
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
});

if (!result.success) {
  throw new Error("NEXT_PUBLIC_API_URL must be an http(s) URL. See client/.env.example.");
}

export const env = result.data;
