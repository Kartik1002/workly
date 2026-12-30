"use client";

import type { ProjectActivity, ProjectActivityPage } from "@workly/shared";
import { History } from "lucide-react";
import Link from "next/link";

import { Panel } from "@/components/shared/page";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { UserAvatar } from "@/components/shared/user-avatar";
import { formatDate, formatDateTime, formatRelativeTime } from "@/lib/dates";
import { PRIORITY_META, PROJECT_STATUS_META, TASK_STATUS_META } from "@/lib/task-meta";

function labelOf(names: Record<string, { label: string }>, key: string | null): string {
  return (key && names[key]?.label) ?? "another value";
}

/** The sentence after the person's name. The same action can be about the project or about one of its tasks. */
export function describeActivity({ action, detail, task }: Pick<ProjectActivity, "action" | "detail" | "task">): string {
  const subject = task ? "the task" : "the project";
  switch (action) {
    case "CREATED":
      return `created ${subject}`;
    case "DETAILS_EDITED":
      return `edited ${subject}`;
    case "STATUS_CHANGED":
      return `changed the status to ${labelOf(task ? TASK_STATUS_META : PROJECT_STATUS_META, detail)}`;
    case "PRIORITY_CHANGED":
      return `changed the priority to ${labelOf(PRIORITY_META, detail)}`;
    case "DUE_DATE_CHANGED":
      return detail ? `moved the ${task ? "due" : "delivery"} date to ${formatDate(detail)}` : "removed the due date";
    case "FORECAST_CHANGED":
      return detail ? `changed the forecast to ${formatDate(detail)}` : "removed the forecast";
    case "PEOPLE_CHANGED":
      return "changed who works on the task";
    case "ASSIGNEE_CHANGED":
      return detail ? `assigned the task to ${detail}` : "removed the assignee";
    case "REVIEWER_CHANGED":
      return detail ? `made ${detail} the reviewer` : "removed the reviewer";
    case "COLLABORATOR_ADDED":
      return `added ${detail} as a collaborator`;
    case "COLLABORATOR_REMOVED":
      return `removed ${detail} as a collaborator`;
    case "COMMENTED":
      return "commented on the task";
    case "ATTACHMENT_ADDED":
      return `attached ${detail}`;
    case "ATTACHMENT_REMOVED":
      return `removed ${detail}`;
    case "SUBTASK_ADDED":
      return `added the subtask “${detail}”`;
    case "SUBTASK_UPDATED":
      return `edited the subtask “${detail}”`;
    case "SUBTASK_DELETED":
      return `deleted the subtask “${detail}”`;
    case "SUBTASK_COMPLETED":
      return `completed the subtask “${detail}”`;
    case "SUBTASK_REOPENED":
      return `reopened the subtask “${detail}”`;
    case "DELETED":
      return "moved the task to the trash";
    case "RESTORED":
      return "restored the task from the trash";
    case "PURGED":
      return `permanently deleted “${detail}”`;
    case "MANAGER_CHANGED":
      return `made ${detail} the project manager`;
    case "MEMBER_ADDED":
      return `added ${detail} to the team`;
    case "MEMBER_UPDATED":
      return `changed the role or allocation of ${detail}`;
    case "MEMBER_REMOVED":
      return `removed ${detail} from the team`;
    case "MILESTONE_ADDED":
      return `added the milestone “${detail}”`;
    case "MILESTONE_UPDATED":
      return `edited the milestone “${detail}”`;
    case "MILESTONE_COMPLETED":
      return `completed the milestone “${detail}”`;
    case "MILESTONE_REOPENED":
      return `reopened the milestone “${detail}”`;
    case "MILESTONE_DELETED":
      return `deleted the milestone “${detail}”`;
    case "FEATURE_ADDED":
      return `added the feature “${detail}”`;
    case "FEATURE_UPDATED":
      return `edited the feature “${detail}”`;
    case "FEATURE_DELETED":
      return `deleted the feature “${detail}”`;
    case "ARCHIVED":
      return "archived the project";
    case "UNARCHIVED":
      return "restored the project from the archive";
  }
}

const SYSTEM = { id: "workly", name: "Workly", jobTitle: "" };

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
          <ol className="space-y-4 px-4 pt-1 pb-4">
            {data.items.map((event) => {
              const actor = event.actor ?? SYSTEM;
              return (
                <li key={event.id} className="flex gap-2.5 text-sm">
                  <UserAvatar user={actor} size="sm" />
                  <div className="min-w-0">
                    <p className="leading-snug break-words"><span className="font-medium">{actor.name}</span> {describeActivity(event)}</p>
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
          {data.total > data.pageSize && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={onPageChange} />}
        </>
      )}
    </Panel>
  );
}
