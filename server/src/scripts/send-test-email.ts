/**
 * Sends one real message, to check the SMTP settings.
 *
 *   npm run email:test -- you@your-domain.com
 */
import { env } from "../config/env.js";
import { sendEmail } from "../services/email.service.js";

const to = process.argv[2];
if (!to) {
  console.error("Say where to send it: npm run email:test -- you@your-domain.com");
  process.exitCode = 1;
} else if (!env.SMTP_HOST) {
  console.error("SMTP_HOST is not set in server/.env, so nothing was sent.");
  process.exitCode = 1;
} else {
  const result = await sendEmail({
    to,
    subject: "Workly can send email",
    heading: "It works",
    paragraphs: ["This message was sent with the SMTP settings of your Workly installation."],
    action: { label: "Open Workly", url: env.WEB_ORIGIN },
    footer: "Sent by hand with npm run email:test.",
  });
  if (result.outcome === "failed") {
    console.error(`Not sent: ${result.reason}`);
    process.exitCode = 1;
  } else {
    console.log(`${env.SMTP_HOST} accepted the message. Look into the mailbox, and the spam folder, to see whether it arrived.`);
  }
}
