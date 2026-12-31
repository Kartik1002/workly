// Bell in the top bar with the number of unread notifications.

"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ErrorState, LoadingRows } from "@/components/shared/states";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { useMarkAllNotificationsRead, useNotifications, useUnreadCount } from "@/hooks/use-notifications";

import { NotificationList } from "./notification-list";

const PREVIEW_COUNT = 5;
const MAX_SHOWN = 99;

export function NotificationMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const unreadCount = useUnreadCount();
  // The list is only needed while the menu is open.
  const { data, error, refetch } = useNotifications({ pageSize: PREVIEW_COUNT }, isOpen);
  const markAllRead = useMarkAllNotificationsRead();
  const close = () => setIsOpen(false);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        render={
          <Button variant="ghost" size="icon" className="relative" aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"} />
        }
      >
        <Bell aria-hidden />
        {unreadCount > 0 && (
          <span aria-hidden className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[0.625rem] font-semibold text-primary-foreground tabular-nums ring-2 ring-card">
            {unreadCount > MAX_SHOWN ? `${MAX_SHOWN}+` : unreadCount}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 max-w-[calc(100vw-1.5rem)] gap-0 overflow-hidden p-0">
        <div className="flex items-center justify-between px-4 py-3">
          <PopoverTitle className="text-sm font-semibold">Notifications</PopoverTitle>
          <Button variant="ghost" size="xs" disabled={unreadCount === 0 || markAllRead.isPending} onClick={() => markAllRead.mutate(undefined)}>
            Mark all as read
          </Button>
        </div>
        <div className="max-h-[60svh] overflow-y-auto">
          {data ? (
            <NotificationList notifications={data.items} onOpen={close} />
          ) : error ? (
            <ErrorState error={error} onRetry={() => void refetch()} />
          ) : (
            <LoadingRows rows={3} />
          )}
        </div>
        <Link href="/notifications" onClick={close} className={buttonVariants({ variant: "ghost", className: "rounded-none border-t border-border" })}>
          View all notifications
        </Link>
      </PopoverContent>
    </Popover>
  );
}
