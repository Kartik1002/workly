// Coloured labels for statuses and priorities. Colours and names come from lib/task-meta.ts.

import type { DeliveryStatusKey, TaskStatusKey } from "@workly/shared";
import type { ReactNode } from "react";

import { DELIVERY_STATUS_META, PRIORITY_META, PROJECT_STATUS_META, TASK_STATUS_META } from "@/lib/task-meta";
import type { ProjectStatus } from "@/types/project";
import type { TaskPriority } from "@/types/task";

export function StatusDot({ color }: { color: string }) {
  return <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
}

export function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-6 w-fit items-center gap-1.5 rounded-md border bg-card px-2 text-xs font-medium whitespace-nowrap">
      {children}
    </span>
  );
}

export function TaskStatusBadge({ status }: { status: TaskStatusKey }) {
  const { label, color } = TASK_STATUS_META[status];
  return (
    <Chip>
      <StatusDot color={color} />
      {label}
    </Chip>
  );
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const { label, color } = PROJECT_STATUS_META[status];
  return (
    <Chip>
      <StatusDot color={color} />
      {label}
    </Chip>
  );
}

export function DeliveryStatusBadge({ status }: { status: DeliveryStatusKey }) {
  const { label, color } = DELIVERY_STATUS_META[status];
  return (
    <Chip>
      <StatusDot color={color} />
      {label}
    </Chip>
  );
}

export function PriorityLabel({ priority }: { priority: TaskPriority }) {
  const { label, color, icon: Icon } = PRIORITY_META[priority];
  return (
    <span className="inline-flex items-center gap-1.5 align-middle text-xs font-medium whitespace-nowrap">
      <Icon aria-hidden className="size-3.5 shrink-0" strokeWidth={2.5} style={{ color }} />
      {label}
    </span>
  );
}
