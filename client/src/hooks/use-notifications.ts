// TanStack Query hooks for notifications. use-live-updates.ts loads them again when there is something new.

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import {
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  type NotificationFilters,
  setNotificationRead,
} from "@/services/notifications.service";

import { useAppMutation } from "./use-app-mutation";

export function useNotifications(filters: NotificationFilters, enabled = true) {
  return useQuery({
    queryKey: ["notifications", "list", filters],
    queryFn: () => listNotifications(filters),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useUnreadCount(): number {
  const { data = 0 } = useQuery({ queryKey: ["notifications", "unread-count"], queryFn: getUnreadCount });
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
