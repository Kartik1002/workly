// List of what happened to a project or task. The API writes the sentences.

"use client";

import type { ProjectActivity, ProjectActivityPage } from "@workly/shared";
import { ArrowRight, History } from "lucide-react";
import Link from "next/link";

import { Panel } from "@/components/shared/page";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { UserAvatar } from "@/components/shared/user-avatar";
import { formatDateTime, formatRelativeTime } from "@/lib/dates";

const SYSTEM = { id: "workly", name: "Workly", jobTitle: "" };

/** Newest first. `showTask` names the task of each event. */
export function ActivityList({ events, showTask = false }: { events: ProjectActivity[]; showTask?: boolean }) {
  return (
    <ol className="px-4 pt-1 pb-4">
      {events.map((event) => {
        const actor = event.actor ?? SYSTEM;
        return (
          <li key={event.id} className="relative flex gap-2.5 pb-4 text-sm before:absolute before:top-7 before:bottom-1 before:left-3 before:w-px before:bg-border last:pb-0 last:before:hidden">
            <UserAvatar user={actor} size="sm" />
            <div className="min-w-0">
              <p className="leading-snug break-words"><span className="font-medium">{actor.name}</span> {event.message}</p>
              {event.change && (
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="rounded bg-muted px-1.5 py-0.5 text-muted-foreground"><span className="sr-only">From </span>{event.change.from}</span>
                  <ArrowRight aria-hidden className="size-3 text-muted-foreground" />
                  <span className="rounded bg-muted px-1.5 py-0.5"><span className="sr-only">To </span>{event.change.to ?? "None"}</span>
                </p>
              )}
              <p className="mt-0.5 text-xs text-muted-foreground">
                {showTask && event.task && (
                  <>
                    <Link href={`/tasks/${event.task.id}`} className="hover:text-primary hover:underline"><span className="font-mono">{event.task.key}</span> {event.task.title}</Link>
                    {" · "}
                  </>
                )}
                <time dateTime={event.createdAt} title={formatDateTime(event.createdAt)}>{formatRelativeTime(event.createdAt)}</time>
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

interface ActivityFeedProps {
  title: string;
  /** Leave out on the page of the task itself. */
  showTask?: boolean;
  query: { data: ProjectActivityPage | undefined; error: Error | null; refetch: () => Promise<unknown> };
  onPageChange: (page: number) => void;
}

export function ActivityFeed({ title, showTask = false, query: { data, error, refetch }, onPageChange }: ActivityFeedProps) {
  return (
    <Panel title={title}>
      {!data ? (
        error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows />
      ) : data.total === 0 ? (
        <EmptyState icon={History} title="No activity yet" />
      ) : (
        <>
          <ActivityList events={data.items} showTask={showTask} />
          {data.total > data.pageSize && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={onPageChange} />}
        </>
      )}
    </Panel>
  );
}
