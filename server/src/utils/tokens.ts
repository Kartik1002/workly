// Random secrets and their hashes, for sessions, invitations and links in emails.

import { createHash, randomBytes } from "node:crypto";

/** 256 random bits. */
export function createToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Random tokens cannot be guessed, so a fast hash is enough. Slow hashes protect guessable secrets. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
