// Keeps the secret of an invitation link out of the address bar and the browser history.

const STORAGE_KEY = "workly.invitation";

/**
 * The token from an invitation link. It is moved out of the address bar, so it is not left in the history, and kept for
 * this tab, because the way to Google or GitHub and back is a page load.
 */
export function takeInvitationToken(): string | null {
  const { hash, pathname, search } = window.location;
  if (hash.length > 1) {
    sessionStorage.setItem(STORAGE_KEY, hash.slice(1));
    window.history.replaceState(null, "", pathname + search);
  }
  return sessionStorage.getItem(STORAGE_KEY);
}

export function forgetInvitationToken(): void {
  sessionStorage.removeItem(STORAGE_KEY);
}
