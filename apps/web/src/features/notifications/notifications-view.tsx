"use client";

import { CheckCheck } from "lucide-react";
import { useState } from "react";

import { PageHeader, Panel } from "@/components/shared/page";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMarkAllNotificationsRead, useNotifications } from "@/hooks/use-notifications";

import { NotificationList } from "./notification-list";

type Filter = "all" | "unread";

export function NotificationsView() {
  const [filter, setFilter] = useState<Filter>("all");
  const { data: notifications, error, refetch } = useNotifications();
  const markAllRead = useMarkAllNotificationsRead();
  const unread = notifications?.filter((notification) => !notification.isRead) ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        title="Notifications"
        description={unread.length > 0 ? `${unread.length} unread` : "You are up to date."}
        actions={
          <Button variant="outline" disabled={unread.length === 0 || markAllRead.isPending} onClick={() => markAllRead.mutate(undefined)}>
            <CheckCheck aria-hidden />
            Mark all as read
          </Button>
        }
      />
      <Tabs value={filter} onValueChange={(next: Filter) => setFilter(next)}>
        <TabsList aria-label="Filter">
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unread">Unread</TabsTrigger>
        </TabsList>
      </Tabs>
      <Panel className="[&>ul]:border-t-0">
        {notifications ? (
          <NotificationList notifications={filter === "unread" ? unread : notifications} />
        ) : error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : (
          <LoadingRows />
        )}
      </Panel>
    </div>
  );
}
