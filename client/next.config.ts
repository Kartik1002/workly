// Next.js settings: security headers for every page, and rendering options.

import type { NextConfig } from "next";

/**
 * What a page of Workly may load and who may show it. Scripts inside the page stay allowed, because Next.js puts its own
 * there and these pages are built once: a nonce would need every page to be rendered for every visitor.
 */
function contentSecurityPolicy(): string {
  // Checked properly in src/config/env.ts. This file is also read by commands that do not need the address.
  const { NEXT_PUBLIC_API_URL: apiUrl, NODE_ENV } = process.env;
  const api = apiUrl && URL.canParse(apiUrl) ? ` ${new URL(apiUrl).origin}` : "";
  const isDevelopment = NODE_ENV === "development";
  return [
    "default-src 'self'",
    // React uses eval for better error messages in development only.
    `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    // Profile pictures come from the API.
    `img-src 'self' data:${api}`,
    `connect-src 'self'${api}${isDevelopment ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy() },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Browsers ignore this on http, so it does nothing during development.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: () => Promise.resolve([{ source: "/:path*", headers: SECURITY_HEADERS }]),
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
