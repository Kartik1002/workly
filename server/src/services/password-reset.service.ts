// "Forgot password": a link by email, and the new password.

import type { ResetPasswordInput } from "@workly/shared";

import { env } from "../config/env.js";
import { LINK_EMAIL_PAUSE_MS, PASSWORD_RESET_LIFETIME_MS } from "../config/session.js";
import { type Db, prisma } from "../database/prisma.js";
import { runInBackground } from "../utils/background.js";
import { createToken, hashToken } from "../utils/tokens.js";
import { notFound } from "./authorization.service.js";
import { canEmail, requireEmail, sendEmail } from "./email.service.js";
import { hashPassword } from "./password.service.js";
import { revokeUserSessions } from "./session.service.js";

/** People without a password may choose one here as well: reading the mail proves that the account is theirs. */
async function sendResetLink(email: string): Promise<void> {
  const user = await prisma.user.findFirst({
    where: { email, deactivatedAt: null },
    select: { id: true, name: true, email: true, passwordReset: { select: { createdAt: true } } },
  });
  if (!user || !canEmail(user.email)) return;
  const lastRequest = user.passwordReset?.createdAt.getTime() ?? 0;
  if (Date.now() - lastRequest < LINK_EMAIL_PAUSE_MS) return;

  const token = createToken();
  const data = { tokenHash: hashToken(token), createdAt: new Date(), expiresAt: new Date(Date.now() + PASSWORD_RESET_LIFETIME_MS) };
  await prisma.passwordReset.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });
  const { outcome } = await sendEmail({
    to: user.email,
    subject: "Choose a new password for Workly",
    heading: "Choose a new password",
    paragraphs: [`Hello ${user.name},`, `Someone asked for a new password for your Workly account. The link works once, for ${PASSWORD_RESET_LIFETIME_MS / 60_000} minutes.`],
    // After "#", because browsers never send that part to a server, so the token stays out of every log.
    action: { label: "Choose a password", url: `${env.WEB_ORIGIN}/reset-password#${token}` },
    footer: "If this was not you, ignore this message. Your password stays as it is.",
  });
  // Otherwise the person would have to wait before trying again, for a message that never came.
  if (outcome === "failed") await prisma.passwordReset.deleteMany({ where: { userId: user.id, tokenHash: data.tokenHash } });
}

/** Returns before anything is looked up, so neither the answer nor its speed tells whether the account exists. */
export function requestPasswordReset(email: string): void {
  requireEmail();
  runInBackground("password reset", () => sendResetLink(email));
}

function findReset(token: string, db: Db) {
  return db.passwordReset.findFirst({
    where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() }, user: { deactivatedAt: null } },
    select: { userId: true },
  });
}

/** Saves the password, uses the link up and signs the person out everywhere. Returns whose password it was. */
export async function resetPassword({ token, password }: ResetPasswordInput): Promise<string> {
  // Before hashing, which is slow on purpose and must not be free for strangers to trigger.
  if (!(await findReset(token, prisma))) throw notFound("Link");
  const passwordHash = await hashPassword(password);
  return prisma.$transaction(async (tx) => {
    // Whoever deletes it may use it. A second request at the same moment waits here and then finds nothing.
    const reset = await findReset(token, tx);
    const { count } = await tx.passwordReset.deleteMany({ where: { tokenHash: hashToken(token) } });
    if (!reset || count === 0) throw notFound("Link");
    await tx.user.update({ where: { id: reset.userId }, data: { passwordHash, updatedById: reset.userId } });
    await revokeUserSessions(reset.userId, {}, tx);
    return reset.userId;
  });
}
