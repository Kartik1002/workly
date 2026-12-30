import { useQuery } from "@tanstack/react-query";

import { listNotifications, markAllNotificationsRead, setNotificationRead } from "@/services/notifications.service";

import { useAppMutation } from "./use-app-mutation";

export function useNotifications() {
  return useQuery({ queryKey: ["notifications"], queryFn: listNotifications });
}

export function useSetNotificationRead() {
  return useAppMutation({
    mutationFn: ({ id, isRead }: { id: string; isRead: boolean }) => setNotificationRead(id, isRead),
  });
}

export function useMarkAllNotificationsRead() {
  return useAppMutation({ mutationFn: () => markAllNotificationsRead() });
}
