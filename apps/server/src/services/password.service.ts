// Hashes and checks passwords with Argon2id.

import { hash, verify } from "@node-rs/argon2";

/** OWASP's minimum recommendation for Argon2id, which is this library's default algorithm. */
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

/** The result contains its own random salt and settings, so the settings can be raised later. */
export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

let decoyHash: Promise<string> | undefined;

/**
 * Checks a password. When there is no hash, because the account is unknown or has no password, it does the
 * same work against a decoy, so the response time does not reveal which emails exist.
 */
export async function verifyPassword(passwordHash: string | null | undefined, password: string): Promise<boolean> {
  if (!passwordHash) {
    decoyHash ??= hashPassword("decoy");
    await verify(await decoyHash, password);
    return false;
  }
  return verify(passwordHash, password);
}
