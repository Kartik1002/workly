// Decides what a failed email means: whether trying again can help, and what may be stored and logged about it.

export interface MailError {
  /** Safe to store and log: without addresses and links, which mail servers like to repeat. */
  reason: string;
  /** Trying again cannot help, for example because the address does not exist. */
  isPermanent: boolean;
}

const MAX_LENGTH = 300;

/**
 * Mail servers answer with 4xx for "not now" and 5xx for "never". A refused sign-in is also a 5xx, but that is a wrong
 * setting, which someone can correct before the next attempt.
 */
export function describeMailError(error: unknown): MailError {
  const { code, responseCode, response } = (error ?? {}) as { code?: unknown; responseCode?: unknown; response?: unknown };
  const isSignIn = code === "EAUTH" || code === "ENOAUTH";
  const answer = typeof response === "string" && !isSignIn ? response : "";
  const reason = [typeof code === "string" ? code : "UNKNOWN", typeof responseCode === "number" ? responseCode : "", answer]
    .filter(Boolean)
    .join(" ")
    .replace(/https?:\/\/\S+/gi, "[link]")
    .replace(/[^\s<>()"'`]+@[^\s<>()"'`]+/g, "[address]")
    .replace(/\s+/g, " ")
    .slice(0, MAX_LENGTH);
  return { reason, isPermanent: !isSignIn && typeof responseCode === "number" && responseCode >= 500 };
}
