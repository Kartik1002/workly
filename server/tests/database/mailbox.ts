// Replaces the mail server in tests. Import this file before anything that reads the settings.

import { vi } from "vitest";

export interface SentEmail {
  to: { address: string };
  subject: string;
  text: string;
}

process.env.SMTP_HOST = "mail.invalid";
process.env.EMAIL_FROM = "Workly <no-reply@mail.invalid>";

/** The messages that were "sent", and a switch to make sending fail. */
export const mailbox = { sent: [] as SentEmail[], isBroken: false };

vi.mock("nodemailer", () => ({
  createTransport: () => ({
    sendMail: (email: SentEmail) => {
      if (mailbox.isBroken) return Promise.reject(new Error("The mail server is down"));
      mailbox.sent.push(email);
      return Promise.resolve();
    },
  }),
}));

/** Messages to one address, in the order they were sent. */
export const sentTo = (address: string) => mailbox.sent.filter((email) => email.to.address === address);

/** The secret at the end of the link in a message. */
export function tokenIn(email: SentEmail | undefined): string {
  const token = /#([\w-]{20,})/.exec(email?.text ?? "")?.[1];
  if (!token) throw new Error("The message has no link with a token.");
  return token;
}
