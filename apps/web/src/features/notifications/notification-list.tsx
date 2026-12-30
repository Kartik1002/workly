"use client";

import { AtSign, BellOff, Clock, type LucideIcon, MessageSquare, RefreshCw, UserPlus } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/states";
import { useSetNotificationRead } from "@/hooks/use-notifications";
import { formatDateTime, formatRelativeTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Notification, NotificationType } from "@/types/notification";

const ICONS: Record<NotificationType, LucideIcon> = {
  ASSIGNED: UserPlus,
  MENTIONED: AtSign,
  COMMENTED: MessageSquare,
  STATUS_CHANGED: RefreshCw,
  DUE_SOON: Clock,
  OVERDUE: Clock,
};

const TASK_FIRST: ReadonlySet<NotificationType> = new Set(["DUE_SOON", "OVERDUE"]);

function NotificationText({ notification }: { notification: Notification }) {
  const taskTitle = <span className="font-medium">{notification.task?.title ?? "a deleted task"}</span>;

  if (TASK_FIRST.has(notification.type)) return <>{taskTitle} {notification.message}</>;
  if (notification.type === "STATUS_CHANGED") {
    return <><span className="font-medium">{notification.actor?.name}</span>: {taskTitle} {notification.message}</>;
  }
  return <><span className="font-medium">{notification.actor?.name}</span> {notification.message} {taskTitle}</>;
}

interface NotificationListProps {
  notifications: Notification[];
  onNavigate?: () => void;
}

export function NotificationList({ notifications, onNavigate }: NotificationListProps) {
  const setRead = useSetNotificationRead();

  if (notifications.length === 0) {
    return <EmptyState icon={BellOff} title="No notifications" description="You are up to date." />;
  }

  return (
    <ul className="divide-y border-t">
      {notifications.map((notification) => {
        const Icon = ICONS[notification.type];
        const { id, isRead, task, createdAt } = notification;
        const text = (
          <>
            <span className={cn("block leading-snug", isRead && "text-muted-foreground")}>
              {!isRead && <span className="sr-only">Unread: </span>}
              <NotificationText notification={notification} />
            </span>
            <time dateTime={createdAt} title={formatDateTime(createdAt)} className="mt-0.5 block text-xs text-muted-foreground">
              {formatRelativeTime(createdAt)}
            </time>
          </>
        );

        return (
          <li key={id} className={cn("flex items-start gap-3 px-4 py-3 text-sm", !isRead && "bg-primary/4")}>
            <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            {task ? (
              <Link
                href={`/tasks/${task.id}`}
                className="min-w-0 flex-1"
                onClick={() => {
                  if (!isRead) setRead.mutate({ id, isRead: true });
                  onNavigate?.();
                }}
              >
                {text}
              </Link>
            ) : (
              <div className="min-w-0 flex-1">{text}</div>
            )}
            <button
              type="button"
              aria-label={isRead ? "Mark as unread" : "Mark as read"}
              title={isRead ? "Mark as unread" : "Mark as read"}
              onClick={() => setRead.mutate({ id, isRead: !isRead })}
              className="flex size-6 shrink-0 items-center justify-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span className={cn("size-2 rounded-full border", isRead ? "border-muted-foreground/60" : "border-primary bg-primary")} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
