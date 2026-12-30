import {
  type Allocation,
  DELIVERY_STATUS_KEYS,
  type DeliveryStatusKey,
  PROJECT_ROLE_KEYS,
  ROLE_KEYS,
  ROLE_NAMES,
  TASK_STATUS_KEYS,
  type TaskStatusKey,
} from "@workly/shared";
import { ChevronsUp, CircleAlert, Equal, type LucideIcon, Minus } from "lucide-react";

import type { ProjectStatus } from "@/types/project";
import { TASK_PRIORITIES, TASK_STATUSES, type TaskPriority, type TaskStatus } from "@/types/task";
import { PROJECT_STATUSES } from "@/types/project";
import type { UserRole } from "@/types/user";

/** The single source of labels and colors, so badges, boards and charts always agree. */

export const TASK_STATUS_META: Record<TaskStatusKey, { label: string; color: string }> = {
  BACKLOG: { label: "Backlog", color: "var(--status-backlog)" },
  ASSIGNED: { label: "Assigned", color: "var(--status-assigned)" },
  IN_PROGRESS: { label: "In Progress", color: "var(--status-in-progress)" },
  IN_REVIEW: { label: "In Review", color: "var(--status-in-review)" },
  TESTING: { label: "Testing", color: "var(--status-testing)" },
  COMPLETED: { label: "Completed", color: "var(--status-completed)" },
  CANCELLED: { label: "Cancelled", color: "var(--muted-foreground)" },
};

export const PRIORITY_META: Record<TaskPriority, { label: string; color: string; icon: LucideIcon }> = {
  URGENT: { label: "Urgent", color: "var(--priority-urgent)", icon: CircleAlert },
  HIGH: { label: "High", color: "var(--priority-high)", icon: ChevronsUp },
  MEDIUM: { label: "Medium", color: "var(--priority-medium)", icon: Equal },
  LOW: { label: "Low", color: "var(--priority-low)", icon: Minus },
};

export const PROJECT_STATUS_META: Record<ProjectStatus, { label: string; color: string }> = {
  PLANNING: { label: "Planning", color: "var(--status-assigned)" },
  ACTIVE: { label: "Active", color: "var(--primary)" },
  AT_RISK: { label: "At Risk", color: "var(--priority-urgent)" },
  ON_HOLD: { label: "On Hold", color: "var(--status-in-progress)" },
  COMPLETED: { label: "Completed", color: "var(--status-completed)" },
  CANCELLED: { label: "Cancelled", color: "var(--muted-foreground)" },
};

/** Milestones and features. */
export const DELIVERY_STATUS_META: Record<DeliveryStatusKey, { label: string; color: string }> = {
  PLANNED: { label: "Planned", color: "var(--status-backlog)" },
  IN_PROGRESS: { label: "In Progress", color: "var(--status-in-progress)" },
  COMPLETED: { label: "Completed", color: "var(--status-completed)" },
};

export interface Option<Value extends string = string> {
  value: Value;
  label: string;
}

/** For lists that come from the API with an ID and a name. */
export function toOptions(items: { id: string; name: string }[]): Option[] {
  return items.map(({ id, name }) => ({ value: id, label: name }));
}

export const PROJECT_ROLE_LABELS: Record<Allocation["projectRole"], string> = {
  DEVELOPER: "Developer",
  TESTER: "Tester",
  DESIGNER: "Designer",
  CONTRIBUTOR: "Contributor",
};

export const PROJECT_ROLE_OPTIONS: Option<Allocation["projectRole"]>[] = PROJECT_ROLE_KEYS.map((value) => ({
  value,
  label: PROJECT_ROLE_LABELS[value],
}));
export const DELIVERY_STATUS_OPTIONS: Option<DeliveryStatusKey>[] = DELIVERY_STATUS_KEYS.map((value) => ({
  value,
  label: DELIVERY_STATUS_META[value].label,
}));
/** Every status the API knows. TASK_STATUS_OPTIONS is for the sample tasks. */
export const ALL_TASK_STATUS_OPTIONS: Option<TaskStatusKey>[] = TASK_STATUS_KEYS.map((value) => ({
  value,
  label: TASK_STATUS_META[value].label,
}));
export const TASK_STATUS_OPTIONS: Option<TaskStatus>[] = TASK_STATUSES.map((value) => ({
  value,
  label: TASK_STATUS_META[value].label,
}));
export const PRIORITY_OPTIONS: Option<TaskPriority>[] = TASK_PRIORITIES.map((value) => ({
  value,
  label: PRIORITY_META[value].label,
}));
export const PROJECT_STATUS_OPTIONS: Option<ProjectStatus>[] = PROJECT_STATUSES.map((value) => ({
  value,
  label: PROJECT_STATUS_META[value].label,
}));
export const ROLE_OPTIONS: Option<UserRole>[] = ROLE_KEYS.map((value) => ({ value, label: ROLE_NAMES[value] }));
