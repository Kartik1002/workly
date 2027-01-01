// Protects the way back after signing in: only paths inside Workly are followed.

/**
 * Where to go after signing in. The path comes from the address bar, so anything that would leave this site,
 * such as "//evil.example", falls back to the start page.
 */
export function getSafePath(path: string | null): string {
  if (!path?.startsWith("/")) return "/";
  const base = "http://workly.invalid";
  const url = URL.canParse(path, base) ? new URL(path, base) : null;
  return url?.origin === base && !url.pathname.startsWith("//") ? `${url.pathname}${url.search}` : "/";
}
