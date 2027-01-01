// Registering a new company and its first administrator. With a mail server, a link confirms the address first.

import { type CompleteSignUpInput, ERROR_CODES, type RegisterCompanyInput } from "@workly/shared";

import { env } from "../config/env.js";
import { LINK_EMAIL_PAUSE_MS, SIGN_UP_LIFETIME_MS } from "../config/session.js";
import { type Db, prisma } from "../database/prisma.js";
import { AppError } from "../utils/app-error.js";
import { runInBackground } from "../utils/background.js";
import { isUniqueViolation } from "../utils/prisma-errors.js";
import { createToken, hashToken } from "../utils/tokens.js";
import { notFound } from "./authorization.service.js";
import { canEmail, type Email, isEmailAvailable, requireEmail, sendEmail } from "./email.service.js";
import { createCompany } from "./organization.service.js";
import { hashPassword } from "./password.service.js";
import { TRANSACTION_OPTIONS } from "./project-change.service.js";

export const canSignUp = env.COMPANY_SIGN_UP === "on";

function requireOpenSignUp(): void {
  if (!canSignUp) throw new AppError(403, ERROR_CODES.FORBIDDEN, "New companies cannot register on this installation.");
}

const hasAccount = (cause?: unknown) =>
  new AppError(409, ERROR_CODES.CONFLICT, "This email address already belongs to an account. Sign in instead.", { cause });

/** Anybody can type anybody's address, so neither message repeats anything that was typed. */
function signUpEmail(isKnown: boolean, token: string): Omit<Email, "to"> {
  return isKnown
    ? {
        subject: "You already have a Workly account",
        heading: "You already have an account",
        paragraphs: ["Someone asked to register a company on Workly with this address, which already belongs to an account. An address can only be in one company."],
        action: { label: "Sign in", url: `${env.WEB_ORIGIN}/login` },
        footer: "If this was not you, ignore this message. Nothing has changed.",
      }
    : {
        subject: "Register your company on Workly",
        heading: "Register your company",
        paragraphs: [`This link confirms your address and continues the registration. It works once, for ${SIGN_UP_LIFETIME_MS / 3_600_000} hours.`],
        // After "#", because browsers never send that part to a server, so the token stays out of every log.
        action: { label: "Continue", url: `${env.WEB_ORIGIN}/signup/confirm#${token}` },
        footer: "If this was not you, ignore this message. Nothing happens without you.",
      };
}

async function sendSignUpLink(email: string): Promise<void> {
  if (!canEmail(email)) return;
  await prisma.companySignUp.deleteMany({ where: { expiresAt: { lte: new Date() } } });
  const earlier = await prisma.companySignUp.findUnique({ where: { email }, select: { createdAt: true } });
  if (earlier && Date.now() - earlier.createdAt.getTime() < LINK_EMAIL_PAUSE_MS) return;

  const isKnown = (await prisma.user.count({ where: { email } })) > 0;
  const token = createToken();
  // Also saved for someone with an account, who never gets the token: it holds back the next message.
  const data = { tokenHash: hashToken(token), createdAt: new Date(), expiresAt: new Date(Date.now() + SIGN_UP_LIFETIME_MS) };
  await prisma.companySignUp.upsert({ where: { email }, create: { email, ...data }, update: data });
  const isSent = await sendEmail({ to: email, ...signUpEmail(isKnown, token) });
  if (!isSent) await prisma.companySignUp.deleteMany({ where: { email, tokenHash: data.tokenHash } });
}

/** Returns before anything is looked up, so neither the answer nor its speed tells whether the address has an account. */
export function requestSignUp(email: string): void {
  requireOpenSignUp();
  requireEmail();
  runInBackground("company sign-up", () => sendSignUpLink(email));
}

async function findSignUp(token: string, db: Db = prisma): Promise<{ email: string }> {
  const signUp = await db.companySignUp.findFirst({
    where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() } },
    select: { email: true },
  });
  if (!signUp) throw notFound("Link");
  return signUp;
}

export async function previewSignUp(token: string): Promise<{ email: string }> {
  requireOpenSignUp();
  return findSignUp(token);
}

/** Creates the company with its administrator, uses the link up, and returns the administrator's ID. */
export async function completeSignUp({ token, password, ...names }: CompleteSignUpInput): Promise<string> {
  requireOpenSignUp();
  // Before hashing, which is slow on purpose and must not be free for strangers to trigger.
  await findSignUp(token);
  const passwordHash = await hashPassword(password);
  return prisma.$transaction(async (tx) => {
    const { email } = await findSignUp(token, tx);
    // Whoever deletes it may use it. A second request at the same moment waits here and then finds nothing.
    const { count } = await tx.companySignUp.deleteMany({ where: { tokenHash: hashToken(token) } });
    if (count === 0) throw notFound("Link");
    // Possible if they joined another company through an invitation since the link was sent.
    if (await tx.user.count({ where: { email } })) {
      throw hasAccount();
    }
    return createCompany(tx, { ...names, email, passwordHash });
  }, TRANSACTION_OPTIONS);
}

/**
 * In one step, for installations without a mail server. The address stays unconfirmed, and the answer tells whether it has an
 * account already. With a mail server this is refused, because it would be a way around the confirmation.
 */
export async function registerCompany({ password, ...input }: RegisterCompanyInput): Promise<string> {
  requireOpenSignUp();
  if (isEmailAvailable) throw new AppError(403, ERROR_CODES.FORBIDDEN, "Confirm your email address first.");
  if (await prisma.user.count({ where: { email: input.email } })) throw hasAccount();
  const passwordHash = await hashPassword(password);
  try {
    return await prisma.$transaction((tx) => createCompany(tx, { ...input, passwordHash }), TRANSACTION_OPTIONS);
  } catch (error) {
    // Two requests with the same address at the same moment.
    throw isUniqueViolation(error) ? hasAccount(error) : error;
  }
}
