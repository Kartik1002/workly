"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { LoadingRows } from "@/components/shared/states";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { useMarkAllNotificationsRead, useNotifications } from "@/hooks/use-notifications";

import { NotificationList } from "./notification-list";

const PREVIEW_COUNT = 5;

export function NotificationMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const { data: notifications } = useNotifications();
  const markAllRead = useMarkAllNotificationsRead();
  const unreadCount = notifications?.filter((notification) => !notification.isRead).length ?? 0;
  const close = () => setIsOpen(false);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        render={
          <Button variant="ghost" size="icon" className="relative" aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"} />
        }
      >
        <Bell aria-hidden />
        {unreadCount > 0 && <span aria-hidden className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary ring-2 ring-card" />}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 max-w-[calc(100vw-1.5rem)] gap-0 overflow-hidden p-0">
        <div className="flex items-center justify-between px-4 py-3">
          <PopoverTitle className="text-sm font-semibold">Notifications</PopoverTitle>
          <Button variant="ghost" size="xs" disabled={unreadCount === 0 || markAllRead.isPending} onClick={() => markAllRead.mutate(undefined)}>
            Mark all as read
          </Button>
        </div>
        <div className="max-h-[60svh] overflow-y-auto">
          {notifications ? <NotificationList notifications={notifications.slice(0, PREVIEW_COUNT)} onNavigate={close} /> : <LoadingRows rows={3} />}
        </div>
        <Link href="/notifications" onClick={close} className={buttonVariants({ variant: "ghost", className: "rounded-none border-t border-border" })}>
          View all notifications
        </Link>
      </PopoverContent>
    </Popover>
  );
}
