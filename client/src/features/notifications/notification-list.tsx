// Renders notifications with links and read marks. Used by the menu, the page and the dashboard.

"use client";

import type { Notification, NotificationTypeKey } from "@workly/shared";
import { AtSign, BellOff, CalendarClock, CircleCheckBig, Clock, Flag, LockOpen, type LucideIcon, MessageSquare, RefreshCw, RotateCcw, UserPlus, Users } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/states";
import { useSetNotificationRead } from "@/hooks/use-notifications";
import { formatDateTime, formatRelativeTime } from "@/lib/dates";
import { cn } from "@/lib/utils";

const ICONS: Record<NotificationTypeKey, LucideIcon> = {
  ASSIGNED: UserPlus,
  COLLABORATOR_ADDED: Users,
  DEADLINE_CHANGED: CalendarClock,
  MENTIONED: AtSign,
  COMPLETED: CircleCheckBig,
  REOPENED: RotateCcw,
  DUE_SOON: Clock,
  OVERDUE: Clock,
  MILESTONE_DUE: Flag,
  UNBLOCKED: LockOpen,
  COMMENTED: MessageSquare,
  STATUS_CHANGED: RefreshCw,
};

/** The task, otherwise the project. Neither once the person can no longer open them. */
function getHref({ task, project }: Notification): string | null {
  if (task) return `/tasks/${task.id}`;
  return project && `/projects/${project.id}`;
}

interface NotificationListProps {
  notifications: Notification[];
  emptyText?: string;
  /** Called when a notification is opened, for example to close the menu. */
  onOpen?: () => void;
}

export function NotificationList({ notifications, emptyText = "You are up to date.", onOpen }: NotificationListProps) {
  const setRead = useSetNotificationRead();

  if (notifications.length === 0) {
    return <EmptyState icon={BellOff} title="No notifications" description={emptyText} />;
  }

  return (
    <ul className="divide-y border-t">
      {notifications.map((notification) => {
        const { id, type, title, description, project, readAt, createdAt } = notification;
        const Icon = ICONS[type];
        const isRead = readAt !== null;
        const href = getHref(notification);
        const text = (
          <>
            <span className={cn("block leading-snug font-medium break-words", isRead && "font-normal text-muted-foreground")}>
              {!isRead && <span className="sr-only">Unread: </span>}
              {title}
            </span>
            <span className={cn("mt-0.5 block leading-snug break-words", isRead && "text-muted-foreground")}>{description}</span>
          </>
        );

        return (
          <li key={id} className={cn("flex items-start gap-3 px-4 py-3 text-sm", !isRead && "bg-primary/4")}>
            <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", type === "OVERDUE" ? "text-danger" : "text-muted-foreground")} />
            <div className="min-w-0 flex-1">
              {href ? (
                <Link
                  href={href}
                  onClick={() => {
                    if (!isRead) setRead.mutate({ id, isRead: true });
                    onOpen?.();
                  }}
                  className="block rounded hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {text}
                </Link>
              ) : (
                text
              )}
              <p className="mt-0.5 text-xs text-muted-foreground">
                {project ? `${project.name} · ` : "No longer available · "}
                <time dateTime={createdAt} title={formatDateTime(createdAt)}>{formatRelativeTime(createdAt)}</time>
              </p>
            </div>
            <button
              type="button"
              aria-label={isRead ? "Mark as unread" : "Mark as read"}
              title={isRead ? "Mark as unread" : "Mark as read"}
              disabled={setRead.isPending}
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
