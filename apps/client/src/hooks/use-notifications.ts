// TanStack Query hooks for notifications. The unread count is asked for every minute.

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import {
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  type NotificationFilters,
  setNotificationRead,
} from "@/services/notifications.service";

import { useAppMutation } from "./use-app-mutation";

/** Nothing pushes to the browser yet, so it asks. TanStack Query pauses this while the tab is in the background. */
const REFRESH_MS = 60_000;

export function useNotifications(filters: NotificationFilters, enabled = true) {
  return useQuery({
    queryKey: ["notifications", "list", filters],
    queryFn: () => listNotifications(filters),
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
    enabled,
  });
}

export function useUnreadCount(): number {
  const { data = 0 } = useQuery({ queryKey: ["notifications", "unread-count"], queryFn: getUnreadCount, refetchInterval: REFRESH_MS });
  return data;
}

export function useSetNotificationRead() {
  return useAppMutation({
    mutationFn: ({ id, isRead }: { id: string; isRead: boolean }) => setNotificationRead(id, isRead),
  });
}

export function useMarkAllNotificationsRead() {
  return useAppMutation({ mutationFn: () => markAllNotificationsRead() });
}
