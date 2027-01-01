// API requests for notifications, and whether anything is new.

import { changesSchema, type NotificationFilter, notificationPageSchema, unreadCountSchema } from "@workly/shared";
import { z } from "zod";

import { apiRequest, toQueryString } from "./api-client";

export interface NotificationFilters {
  filter?: NotificationFilter;
  page?: number;
  pageSize?: number;
}

export function listNotifications(filters: NotificationFilters) {
  return apiRequest(`/notifications${toQueryString({ ...filters })}`, notificationPageSchema);
}

export function getChanges() {
  return apiRequest("/changes", changesSchema);
}

export async function getUnreadCount(): Promise<number> {
  return (await apiRequest("/notifications/unread-count", unreadCountSchema)).count;
}

export function setNotificationRead(id: string, isRead: boolean) {
  return apiRequest(`/notifications/${id}`, z.null(), { method: "PATCH", body: { isRead } });
}

export function markAllNotificationsRead() {
  return apiRequest("/notifications/read-all", z.null(), { method: "POST" });
}
