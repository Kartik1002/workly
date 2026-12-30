import Link from "next/link";

import { UserAvatar } from "@/components/shared/user-avatar";
import { formatDate, formatDateTime, formatRelativeTime } from "@/lib/dates";
import { PRIORITY_META, TASK_STATUS_META } from "@/lib/task-meta";
import type { Activity, TaskPriority, TaskStatus } from "@/types/task";

function describe({ action, detail }: Activity): string {
  switch (action) {
    case "CREATED":
      return "created this task";
    case "STATUS_CHANGED":
      return `changed the status to ${TASK_STATUS_META[detail as TaskStatus].label}`;
    case "PRIORITY_CHANGED":
      return `changed the priority to ${PRIORITY_META[detail as TaskPriority].label}`;
    case "DUE_DATE_CHANGED":
      return detail ? `changed the due date to ${formatDate(detail)}` : "removed the due date";
    case "PEOPLE_CHANGED":
      return "changed who is working on this";
    case "DETAILS_EDITED":
      return "edited the details";
    case "COMMENTED":
      return "added a comment";
    case "ATTACHMENT_ADDED":
      return `attached ${detail}`;
    case "ATTACHMENT_REMOVED":
      return `removed ${detail}`;
    case "SUBTASK_ADDED":
      return `added the subtask “${detail}”`;
    case "SUBTASK_COMPLETED":
      return `completed “${detail}”`;
    case "SUBTASK_REOPENED":
      return `reopened “${detail}”`;
    case "RESTORED":
      return "restored this task from the trash";
  }
}

export function ActivityList({ activity, showTask = false }: { activity: Activity[]; showTask?: boolean }) {
  return (
    <ol className="space-y-4">
      {activity.map((entry) => (
        <li key={entry.id} className="flex gap-2.5 text-sm">
          <UserAvatar user={entry.actor} size="sm" />
          <div className="min-w-0">
            <p className="leading-snug break-words">
              <span className="font-medium">{entry.actor.name}</span> {describe(entry)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {showTask && (
                <>
                  <Link href={`/tasks/${entry.task.id}`} className="hover:text-primary">{entry.task.title}</Link>
                  {" · "}
                </>
              )}
              <time dateTime={entry.createdAt} title={formatDateTime(entry.createdAt)}>{formatRelativeTime(entry.createdAt)}</time>
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
