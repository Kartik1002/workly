// Page with all notifications, filters and pages.

"use client";

import type { NotificationFilter } from "@workly/shared";
import { CheckCheck } from "lucide-react";
import { useState } from "react";

import { PageHeader, Panel } from "@/components/shared/page";
import { Pagination } from "@/components/shared/pagination";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMarkAllNotificationsRead, useNotifications, useUnreadCount } from "@/hooks/use-notifications";
import { cn } from "@/lib/utils";

import { NotificationList } from "./notification-list";

const PAGE_SIZE = 20;
const EMPTY_TEXT: Record<NotificationFilter, string> = {
  all: "Assignments, mentions and deadlines will appear here.",
  unread: "You have read everything.",
  read: "Notifications you have read will appear here.",
};

export function NotificationsView() {
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [page, setPage] = useState(1);
  const { data, error, isPlaceholderData, refetch } = useNotifications({ filter, page, pageSize: PAGE_SIZE });
  const unreadCount = useUnreadCount();
  const markAllRead = useMarkAllNotificationsRead();

  // Reading the last one of the last page leaves that page empty.
  const lastPage = data && !isPlaceholderData ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : page;
  if (page > lastPage) setPage(lastPage);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        title="Notifications"
        description={unreadCount > 0 ? `${unreadCount} unread` : "You are up to date."}
        actions={
          <Button variant="outline" disabled={unreadCount === 0 || markAllRead.isPending} onClick={() => markAllRead.mutate(undefined)}>
            <CheckCheck aria-hidden />
            Mark all as read
          </Button>
        }
      />
      <Tabs
        value={filter}
        onValueChange={(next: NotificationFilter) => {
          setFilter(next);
          setPage(1);
        }}
      >
        <TabsList aria-label="Filter">
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unread">Unread</TabsTrigger>
          <TabsTrigger value="read">Read</TabsTrigger>
        </TabsList>
      </Tabs>
      <Panel className={cn("transition-opacity [&>ul]:border-t-0", isPlaceholderData && "opacity-60")}>
        {data ? (
          <>
            <NotificationList notifications={data.items} emptyText={EMPTY_TEXT[filter]} />
            {data.total > PAGE_SIZE && <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />}
          </>
        ) : error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : (
          <LoadingRows />
        )}
      </Panel>
    </div>
  );
}
