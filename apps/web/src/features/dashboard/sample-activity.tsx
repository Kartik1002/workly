import { UserAvatar } from "@/components/shared/user-avatar";
import { formatDateTime, formatRelativeTime } from "@/lib/dates";
import { TASK_STATUS_META } from "@/lib/task-meta";
import type { SampleActivity, TaskStatus } from "@/types/task";

function describe({ action, detail }: SampleActivity): string {
  switch (action) {
    case "CREATED":
      return "created this task";
    case "STATUS_CHANGED":
      return `changed the status to ${TASK_STATUS_META[detail as TaskStatus].label}`;
    case "COMMENTED":
      return "added a comment";
    case "ATTACHMENT_ADDED":
      return `attached ${detail}`;
  }
}

/** Its tasks do not exist in the database, so their names are not links. */
export function SampleActivityList({ activity }: { activity: SampleActivity[] }) {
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
              {entry.task.title}{" · "}
              <time dateTime={entry.createdAt} title={formatDateTime(entry.createdAt)}>{formatRelativeTime(entry.createdAt)}</time>
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
