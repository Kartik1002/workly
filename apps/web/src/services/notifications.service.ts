import { byNewest, findOrThrow, getDb, respond, toNotification } from "@/mocks/db";
import type { Notification } from "@/types/notification";

export function getOwnNotifications(): Notification[] {
  const db = getDb();
  return db.notifications
    .filter((notification) => notification.recipientId === db.currentUserId)
    .sort(byNewest)
    .map(toNotification);
}

export function listNotifications(): Promise<Notification[]> {
  return respond(getOwnNotifications());
}

export async function setNotificationRead(id: string, isRead: boolean): Promise<void> {
  findOrThrow(getDb().notifications, id, "Notification").isRead = isRead;
  return respond(undefined);
}

export function markAllNotificationsRead(): Promise<void> {
  const db = getDb();
  for (const notification of db.notifications) {
    if (notification.recipientId === db.currentUserId) notification.isRead = true;
  }
  return respond(undefined);
}
