// Steps of a task, each with an owner and a status.

"use client";

import { MAX_SUBTASKS, type Subtask, type TaskDetails } from "@workly/shared";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { SelectField } from "@/components/shared/fields";
import { Panel } from "@/components/shared/page";
import { ProgressBar } from "@/components/shared/progress-bar";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateSubtask, useDeleteSubtask, useUpdateSubtask } from "@/hooks/use-tasks";
import { type Option, SUBTASK_STATUS_OPTIONS } from "@/lib/task-meta";
import { cn } from "@/lib/utils";
import { useCurrentUser } from "@/providers/session-provider";

import { useTeamOptions, withCurrent } from "./use-team-options";

const NOBODY: Option = { value: "", label: "No owner" };

interface SubtaskFormProps {
  subtask?: Subtask;
  team: Option[];
  isPending: boolean;
  onSubmit: (values: { title: string; ownerId: string | null }) => void;
  onCancel?: () => void;
}

function SubtaskForm({ subtask, team, isPending, onSubmit, onCancel }: SubtaskFormProps) {
  const [title, setTitle] = useState(subtask?.title ?? "");
  const [ownerId, setOwnerId] = useState(subtask?.owner?.id ?? "");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (title.trim()) onSubmit({ title: title.trim(), ownerId: ownerId || null });
  };
  return (
    <form onSubmit={submit} className="flex flex-wrap gap-2">
      <Input
        aria-label={subtask ? "Subtask title" : "New subtask"}
        placeholder="Add a subtask"
        className="min-w-48 flex-1"
        value={title}
        maxLength={200}
        autoFocus={subtask !== undefined}
        onChange={(event) => setTitle(event.target.value)}
      />
      <SelectField
        label="Subtask owner"
        className="w-40"
        value={ownerId}
        options={[NOBODY, ...withCurrent(team, subtask?.owner ? [subtask.owner] : [])]}
        onChange={setOwnerId}
      />
      <Button type="submit" variant="outline" disabled={!title.trim() || isPending}>
        {subtask ? "Save" : <><Plus aria-hidden />Add</>}
      </Button>
      {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>}
    </form>
  );
}

function SubtaskRow({ taskId, subtask, team, canManage }: { taskId: string; subtask: Subtask; team: Option[]; canManage: boolean }) {
  const update = useUpdateSubtask(taskId, subtask.id);
  const remove = useDeleteSubtask(taskId);
  const canDelete = !useCurrentUser().organization.isDemo;
  const [mode, setMode] = useState<"edit" | "delete">();
  const { title, status, owner } = subtask;
  const close = () => setMode(undefined);

  if (mode === "edit") {
    return (
      <li className="px-4 py-2.5">
        <SubtaskForm subtask={subtask} team={team} isPending={update.isPending} onSubmit={(values) => update.mutate(values, { onSuccess: close })} onCancel={close} />
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2 text-sm">
      <SelectField
        label={`Status of ${title}`}
        className="w-32"
        value={status}
        options={SUBTASK_STATUS_OPTIONS}
        disabled={!subtask.canSetStatus || update.isPending}
        onChange={(next) => update.mutate({ status: next })}
      />
      <span className={cn("min-w-40 flex-1 break-words", status === "COMPLETED" && "text-muted-foreground line-through")}>{title}</span>
      {owner && <UserAvatar user={owner} size="sm" />}
      {canManage && (
        <span className="flex">
          <Button variant="ghost" size="icon-sm" aria-label={`Edit ${title}`} onClick={() => setMode("edit")}><Pencil aria-hidden /></Button>
          {canDelete && <Button variant="ghost" size="icon-sm" aria-label={`Delete ${title}`} onClick={() => setMode("delete")}><Trash2 aria-hidden /></Button>}
        </span>
      )}
      {mode === "delete" && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && close()}
          title="Delete this subtask?"
          description={`“${title}” is removed for good. Subtasks do not go to the trash.`}
          confirmLabel="Delete"
          isPending={remove.isPending}
          onConfirm={() => remove.mutate(subtask.id, { onSuccess: close })}
        />
      )}
    </li>
  );
}

export function TaskSubtasks({ task }: { task: TaskDetails }) {
  const canManage = task.access.actions.includes("MANAGE_SUBTASKS");
  const create = useCreateSubtask(task.id);
  const [addedCount, setAddedCount] = useState(0);
  const team = useTeamOptions(canManage ? task.project.id : undefined);
  const { subtasks, subtaskCount, completedSubtaskCount } = task;

  return (
    <Panel title="Subtasks" description={subtaskCount > 0 ? `${completedSubtaskCount} of ${subtaskCount} completed` : "No subtasks yet"}>
      {subtaskCount > 0 && (
        <>
          <div className="px-4 pb-3"><ProgressBar value={Math.round((completedSubtaskCount / subtaskCount) * 100)} label="Subtasks completed" /></div>
          <ul className="divide-y border-t">
            {subtasks.map((subtask) => <SubtaskRow key={subtask.id} taskId={task.id} subtask={subtask} team={team} canManage={canManage} />)}
          </ul>
        </>
      )}
      {canManage && subtaskCount < MAX_SUBTASKS && (
        <div className="border-t p-4">
          {/* A new key empties the form after each own addition. What colleagues add must not clear what is being typed. */}
          <SubtaskForm
            key={addedCount}
            team={team}
            isPending={create.isPending}
            onSubmit={(values) => create.mutate(values, { onSuccess: () => setAddedCount(addedCount + 1) })}
          />
        </div>
      )}
    </Panel>
  );
}
