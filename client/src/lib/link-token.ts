// Keeps the secrets of links from emails out of the address bar and the browser history.

/** One for each kind of link. */
export type LinkKind = "invitation" | "password-reset" | "sign-up";

const storageKey = (kind: LinkKind) => `workly.${kind}`;

/**
 * The token from the link that opened this page. It is moved out of the address bar, so it is not left in the history,
 * and kept for this tab, so that it survives a reload, and the way to Google or GitHub and back.
 */
export function takeLinkToken(kind: LinkKind): string | null {
  const { hash, pathname, search } = window.location;
  if (hash.length > 1) {
    sessionStorage.setItem(storageKey(kind), hash.slice(1));
    window.history.replaceState(null, "", pathname + search);
  }
  return sessionStorage.getItem(storageKey(kind));
}

export function forgetLinkToken(kind: LinkKind): void {
  sessionStorage.removeItem(storageKey(kind));
}
