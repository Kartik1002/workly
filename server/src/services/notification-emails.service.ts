// Sends notifications by email, after they were saved. The notifications themselves are the list of what to send.

import { env } from "../config/env.js";
import { prisma } from "../database/prisma.js";
import { runInBackground } from "../utils/background.js";
import { logger } from "../utils/logger.js";
import { isEmailAvailable, sendEmail } from "./email.service.js";

const BATCH_SIZE = 200;
/** After this many failures a message is given up. The notification itself stays in the app. */
const MAX_ATTEMPTS = 5;
const LISTED_IN_ONE_EMAIL = 20;

interface ClaimedNotification {
  id: string;
  recipientId: string;
}

/**
 * Takes waiting messages for this run. Other servers skip rows that are being taken, and rows that were taken less than
 * five minutes ago, so nobody gets a message twice. A run that dies leaves its rows to a later one.
 */
function claim(organizationId: string | null): Promise<ClaimedNotification[]> {
  return prisma.$queryRaw<ClaimedNotification[]>`
    UPDATE notifications SET email_attempts = email_attempts + 1, email_claimed_at = now()
    WHERE id IN (
      SELECT n.id FROM notifications n JOIN users u ON u.id = n.recipient_id
      WHERE n.email_due
        AND (n.email_claimed_at IS NULL OR n.email_claimed_at < now() - interval '5 minutes')
        AND (${organizationId}::uuid IS NULL OR u.organization_id = ${organizationId}::uuid)
      ORDER BY n.created_at
      LIMIT ${BATCH_SIZE}
      FOR UPDATE OF n SKIP LOCKED
    )
    RETURNING id, recipient_id AS "recipientId"`;
}

const succeeded = async (email: Parameters<typeof sendEmail>[0]) => (await sendEmail(email)).outcome !== "failed";

async function emailPerson(recipientId: string, ids: string[]): Promise<boolean> {
  const recipient = await prisma.user.findUniqueOrThrow({
    where: { id: recipientId },
    select: {
      email: true,
      deactivatedAt: true,
      emailNotifications: true,
      // What was read in the app meanwhile needs no message.
      notifications: {
        where: { id: { in: ids }, readAt: null },
        select: { title: true, description: true, projectId: true, taskId: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  const { notifications } = recipient;
  const first = notifications[0];
  if (!first || recipient.deactivatedAt || !recipient.emailNotifications) return true;

  const footer = "You get this because email notifications are on. Turn them off in Workly under Settings.";
  if (notifications.length === 1) {
    return succeeded({
      to: recipient.email,
      subject: first.title,
      heading: first.title,
      paragraphs: [first.description],
      action: { label: "Open in Workly", url: `${env.WEB_ORIGIN}${first.taskId ? `/tasks/${first.taskId}` : `/projects/${first.projectId}`}` },
      footer,
    });
  }
  const listed = notifications.slice(0, LISTED_IN_ONE_EMAIL).map(({ title, description }) => `${title}\n${description}`);
  const more = notifications.length - listed.length;
  const heading = `You have ${notifications.length} new notifications`;
  return succeeded({
    to: recipient.email,
    subject: heading,
    heading,
    paragraphs: [...listed, ...(more > 0 ? [`And ${more} more.`] : [])],
    action: { label: "Open notifications", url: `${env.WEB_ORIGIN}/notifications` },
    footer,
  });
}

/** Sends everything that is waiting, one message per person. Returns how many were sent. May run at any moment. */
export async function deliverNotificationEmails(organizationId: string | null = null): Promise<number> {
  if (!isEmailAvailable) return 0;
  let sent = 0;
  for (;;) {
    const claimed = await claim(organizationId);
    for (const recipientId of new Set(claimed.map((row) => row.recipientId))) {
      const ids = claimed.filter((row) => row.recipientId === recipientId).map((row) => row.id);
      if (await emailPerson(recipientId, ids)) {
        sent += 1;
        await prisma.notification.updateMany({ where: { id: { in: ids } }, data: { emailDue: false } });
      } else {
        const { count } = await prisma.notification.updateMany({ where: { id: { in: ids }, emailAttempts: { gte: MAX_ATTEMPTS } }, data: { emailDue: false } });
        if (count > 0) logger.warn({ notifications: count }, "Gave up sending notifications by email");
      }
    }
    if (claimed.length < BATCH_SIZE) return sent;
  }
}

/** For after a change was saved. Also retries what failed earlier. */
export function deliverNotificationEmailsSoon(): void {
  if (isEmailAvailable) runInBackground("notification emails", () => deliverNotificationEmails());
}
