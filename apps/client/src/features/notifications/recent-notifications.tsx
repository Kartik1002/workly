// The latest notifications on the personal dashboard.

"use client";

import Link from "next/link";

import { Panel } from "@/components/shared/page";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { useNotifications } from "@/hooks/use-notifications";

import { NotificationList } from "./notification-list";

const SHOWN = 4;

/** For the personal dashboard. */
export function RecentNotifications() {
  const { data, error, refetch } = useNotifications({ pageSize: SHOWN });
  return (
    <Panel title="Notifications" action={<Link href="/notifications" className="text-xs font-medium text-primary hover:underline">View all</Link>}>
      {data ? <NotificationList notifications={data.items} /> : error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows rows={3} />}
    </Panel>
  );
}
