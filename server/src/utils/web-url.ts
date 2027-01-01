// Builds addresses of the web app, for sending the browser back after Google or GitHub.

import { env } from "../config/env.js";

/** Pages of the web app that the API sends people to. Fixed, so a request can never choose another website. */
type WebPage = "/login" | "/invite" | "/settings";

export function toWebUrl(page: WebPage, params: Record<string, string>): string {
  const url = new URL(page, env.WEB_ORIGIN);
  url.search = new URLSearchParams(params).toString();
  return url.href;
}
