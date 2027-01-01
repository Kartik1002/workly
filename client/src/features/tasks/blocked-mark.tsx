// Small sign on cards and rows of tasks that wait for others.

import type { Task } from "@workly/shared";
import { Lock } from "lucide-react";

import { isClosedTask } from "@/lib/task-meta";

export function BlockedMark({ task: { openBlockerCount: count, status } }: { task: Task }) {
  if (count === 0 || isClosedTask(status)) return null;
  const text = `Blocked by ${count} ${count === 1 ? "task" : "tasks"}`;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 self-center text-xs text-danger tabular-nums" title={text}>
      <Lock aria-hidden className="size-3.5" />
      <span className="sr-only">{text}</span>
      <span aria-hidden>{count}</span>
    </span>
  );
}
