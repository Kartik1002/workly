// Words for the activity feeds. Written from the recorded facts when a feed is read, so better wording also reaches
// old events.

import type { ActivityActionKey } from "@workly/shared";

import { formatDate } from "./dates.js";

interface RecordedEvent {
  action: ActivityActionKey;
  detail: string | null;
  previous: string | null;
  /** The event is about a task, not about the project itself. */
  isTask: boolean;
}

const formatDay = (date: string) => formatDate(new Date(date));
/** IN_REVIEW becomes "In Review", as on the badges. */
export const formatKey = (key: string) =>
  key
    .split("_")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
const formatName = (name: string) => name;

/** Events that replace one value with another, and how to write those values. */
const VALUE_FORMATS: Partial<Record<ActivityActionKey, (value: string) => string>> = {
  STATUS_CHANGED: formatKey,
  COMPLETED: formatKey,
  REOPENED: formatKey,
  PRIORITY_CHANGED: formatKey,
  DUE_DATE_CHANGED: formatDay,
  FORECAST_CHANGED: formatDay,
  ASSIGNEE_CHANGED: formatName,
  REVIEWER_CHANGED: formatName,
  MANAGER_CHANGED: formatName,
};

/** Null without an old value: then the sentence already says everything. */
export function readChange({ action, detail, previous }: Omit<RecordedEvent, "isTask">): { from: string; to: string | null } | null {
  const format = VALUE_FORMATS[action];
  return format && previous !== null ? { from: format(previous), to: detail === null ? null : format(detail) } : null;
}

/** The sentence after the person's name. The same action can be about the project or about one of its tasks. */
export function describeActivity({ action, detail, isTask }: Omit<RecordedEvent, "previous">): string {
  const subject = isTask ? "the task" : "the project";
  const value = detail === null ? "another value" : (VALUE_FORMATS[action]?.(detail) ?? detail);
  switch (action) {
    case "CREATED":
      return `created ${subject}`;
    case "DETAILS_EDITED":
      return `edited ${subject}`;
    case "STATUS_CHANGED":
      return `changed the status to ${value}`;
    case "COMPLETED":
      return `completed ${subject}`;
    case "REOPENED":
      return `reopened ${subject}`;
    case "PRIORITY_CHANGED":
      return `changed the priority to ${value}`;
    case "DUE_DATE_CHANGED":
      return detail ? `moved the ${isTask ? "due" : "delivery"} date to ${value}` : "removed the due date";
    case "FORECAST_CHANGED":
      return detail ? `changed the forecast to ${value}` : "removed the forecast";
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
    case "COMMENT_DELETED":
      return detail ? `deleted a comment by ${detail}` : "deleted their comment";
    case "ATTACHMENT_ADDED":
      return `attached ${detail}`;
    case "ATTACHMENT_REMOVED":
      return `removed the attachment ${detail}`;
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
    case "BLOCKER_ADDED":
      return `marked the task as blocked by ${detail}`;
    case "BLOCKER_REMOVED":
      return `removed ${detail} as a blocker`;
    case "TIME_LOGGED":
      return `logged ${detail}`;
    case "TIME_REMOVED":
      return `removed ${detail} of logged time`;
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
