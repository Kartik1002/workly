// The only place that talks to the mail server.

import { emailSchema, ERROR_CODES } from "@workly/shared";
import { createTransport, type Transporter } from "nodemailer";

import { canReceiveEmail } from "../config/email.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";
import { cleanHeader, type EmailParts, renderEmail } from "../utils/email-content.js";
import { describeMailError, type MailError } from "../utils/mail-error.js";
import { logger } from "../utils/logger.js";

const TIMEOUT_MS = 10_000;

/**
 * - smtp: messages are sent.
 * - console: in development without a mail server, messages are printed, so every flow can be tried.
 * - off: nothing is sent, and features that need email say so.
 */
const MODE = env.SMTP_HOST ? "smtp" : env.NODE_ENV === "development" ? "console" : "off";

export const isEmailAvailable = MODE !== "off";

/** False for sample accounts once messages really leave the computer. */
export function canEmail(address: string): boolean {
  return MODE === "console" || (MODE === "smtp" && canReceiveEmail(address));
}

/** For requests that make no sense without email. */
export function requireEmail(): void {
  if (!isEmailAvailable) throw new AppError(503, ERROR_CODES.EMAIL_UNAVAILABLE, "Email is not set up on this installation.");
}

let transporter: Transporter | undefined;

function getTransporter(): Transporter {
  transporter ??= createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    // A connection that starts in plain text must be upgraded before anything is sent.
    requireTLS: !env.SMTP_SECURE && env.NODE_ENV === "production",
    ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } } : {}),
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
  });
  return transporter;
}

export interface Email extends EmailParts {
  to: string;
  subject: string;
  /** The same for the same message. Resend then drops a second copy, for example if this server stopped before it saved that the first was sent. */
  idempotencyKey?: string;
}

/** "sent" means that the mail server took the message, not that it arrived. "printed" means that it only went to the terminal. */
export type EmailResult = { outcome: "sent" | "printed" } | ({ outcome: "failed" } & MailError);

/**
 * Sends one message. Never throws: a mail problem must not undo the change that caused the message. Neither the address nor
 * the text is logged, because links in messages are secrets.
 */
export async function sendEmail({ to, subject, idempotencyKey, ...parts }: Email): Promise<EmailResult> {
  if (!emailSchema.safeParse(to).success) return { outcome: "failed", reason: "Not a valid address", isPermanent: true };
  if (!canEmail(to)) return { outcome: "failed", reason: "This address never gets email", isPermanent: true };
  const { text, html } = renderEmail(parts);
  const title = cleanHeader(subject);
  if (MODE === "console") {
    console.log(`\n----- Email preview. NOTHING WAS SENT, because SMTP_HOST is not set -----\nTo: ${to}\nSubject: ${title}\n\n${text}\n-----\n`);
    return { outcome: "printed" };
  }
  try {
    await getTransporter().sendMail({
      from: env.EMAIL_FROM,
      to: { name: "", address: to },
      subject: title,
      text,
      html,
      ...(idempotencyKey && env.SMTP_HOST?.endsWith("resend.com") ? { headers: { "Resend-Idempotency-Key": idempotencyKey } } : {}),
    });
    return { outcome: "sent" };
  } catch (error) {
    const problem = describeMailError(error);
    logger.error(problem, "An email could not be sent");
    return { outcome: "failed", ...problem };
  }
}
