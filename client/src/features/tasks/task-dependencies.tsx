// Which tasks must be finished before this one, and which wait for it.

"use client";

import { type LinkedTask, MAX_BLOCKERS, type TaskDetails } from "@workly/shared";
import { X } from "lucide-react";
import Link from "next/link";

import { TaskStatusBadge } from "@/components/shared/badges";
import { Panel } from "@/components/shared/page";
import { ProjectTaskPicker } from "@/components/shared/search-picker";
import { Button } from "@/components/ui/button";
import { useAddBlocker, useRemoveBlocker } from "@/hooks/use-tasks";
import { isClosedTask } from "@/lib/task-meta";
import { cn } from "@/lib/utils";

interface LinkedTasksProps {
  title: string;
  tasks: LinkedTask[];
  isBusy?: boolean;
  onRemove?: (id: string) => void;
}

function LinkedTasks({ title, tasks, isBusy, onRemove }: LinkedTasksProps) {
  if (tasks.length === 0) return null;
  return (
    <div className="border-t">
      <h3 className="px-4 pt-3 pb-1 text-xs font-medium text-muted-foreground">{title}</h3>
      <ul className="divide-y">
        {tasks.map(({ id, key, title: name, status }) => (
          <li key={id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2 text-sm">
            <Link href={`/tasks/${id}`} className="flex min-w-40 flex-1 items-baseline gap-2.5 hover:text-primary hover:underline">
              <span className="shrink-0 font-mono text-xs text-muted-foreground">{key}</span>
              <span className={cn("break-words", isClosedTask(status) && "text-muted-foreground line-through")}>{name}</span>
            </Link>
            <TaskStatusBadge status={status} />
            {onRemove && (
              <Button variant="ghost" size="icon-sm" disabled={isBusy} aria-label={`Remove ${key} as a blocker`} onClick={() => onRemove(id)}><X aria-hidden /></Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TaskDependencies({ task }: { task: TaskDetails }) {
  const add = useAddBlocker(task.id);
  const remove = useRemoveBlocker(task.id);
  const { blockedBy, blocking, openBlockerCount } = task;
  const canEdit = task.access.actions.includes("EDIT");
  const canAdd = canEdit && !isClosedTask(task.status) && blockedBy.length < MAX_BLOCKERS;
  if (!canAdd && blockedBy.length === 0 && blocking.length === 0) return null;

  const description =
    blockedBy.length === 0 ? "Nothing has to be finished first" : openBlockerCount === 0 ? "Everything before it is finished" : `${openBlockerCount} of ${blockedBy.length} still open`;
  return (
    <Panel title="Dependencies" description={description}>
      <LinkedTasks title="Blocked by" tasks={blockedBy} isBusy={remove.isPending} onRemove={canEdit ? (id) => remove.mutate(id) : undefined} />
      <LinkedTasks title="Blocks" tasks={blocking} />
      {canAdd && (
        <div className="border-t p-4">
          <ProjectTaskPicker
            isSingle
            projectId={task.project.id}
            placeholder={add.isPending ? "Adding…" : "Add a task that must be finished first"}
            excludedIds={[task.id, ...[...blockedBy, ...blocking].map(({ id }) => id)]}
            selected={[]}
            onChange={([blocker]) => blocker && add.mutate(blocker.value)}
          />
        </div>
      )}
    </Panel>
  );
}
