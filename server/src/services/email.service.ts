// The only place that talks to the mail server.

import { ERROR_CODES } from "@workly/shared";
import { createTransport, type Transporter } from "nodemailer";

import { canReceiveEmail } from "../config/email.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";
import { type EmailParts, renderEmail } from "../utils/email-content.js";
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
    // Port 465 is encrypted from the first byte. On the others the connection must be upgraded before anything is sent.
    secure: env.SMTP_PORT === 465,
    requireTLS: env.SMTP_PORT !== 465 && env.NODE_ENV === "production",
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
}

/**
 * Sends one message and returns whether the mail server took it. Never throws: a mail problem must not undo the change
 * that caused the message. Neither the address nor the text is logged, because links in messages are secrets.
 */
export async function sendEmail({ to, subject, ...parts }: Email): Promise<boolean> {
  if (!canEmail(to)) return false;
  const { text, html } = renderEmail(parts);
  if (MODE === "console") {
    console.log(`\n----- Email (not sent: SMTP_HOST is not set) -----\nTo: ${to}\nSubject: ${subject}\n\n${text}\n-----\n`);
    return true;
  }
  try {
    await getTransporter().sendMail({ from: env.EMAIL_FROM, to: { name: "", address: to }, subject, text, html });
    return true;
  } catch (error) {
    const { code, responseCode } = error as { code?: unknown; responseCode?: unknown };
    logger.error({ code, responseCode }, "An email could not be sent");
    return false;
  }
}
