// Random secrets and their hashes, for sessions, invitations and sign-in at providers.

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** 256 random bits. */
export function createToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Random tokens cannot be guessed, so a fast hash is enough. Slow hashes protect guessable secrets. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** PKCE: the provider gets this first and the verifier later, so a stolen code is useless without the verifier. */
export function pkceChallenge(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function isSameToken(a: string, b: string): boolean {
  return timingSafeEqual(Buffer.from(hashToken(a)), Buffer.from(hashToken(b)));
}
