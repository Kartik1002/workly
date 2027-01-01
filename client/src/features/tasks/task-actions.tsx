// Menu with edit and delete for one task.

"use client";

import type { Task, TaskStatusKey } from "@workly/shared";
import { Ellipsis, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";

import { StatusDot } from "@/components/shared/badges";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useDeleteTask } from "@/hooks/use-tasks";
import { TASK_STATUS_META } from "@/lib/task-meta";

import { EditTaskDialog } from "./task-dialog";

interface DeleteTaskDialogProps {
  task: Pick<Task, "id" | "key">;
  onClose: () => void;
  onDeleted?: () => void;
}

export function DeleteTaskDialog({ task, onClose, onDeleted }: DeleteTaskDialogProps) {
  const deleteTask = useDeleteTask();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Move ${task.key} to the trash?`}
      description="It disappears from lists, boards and progress figures. You can restore it from the trash until it expires there."
      confirmLabel="Move to trash"
      isPending={deleteTask.isPending}
      onConfirm={() =>
        deleteTask.mutate(task.id, {
          onSuccess: () => {
            onClose();
            onDeleted?.();
          },
        })
      }
    />
  );
}

/** Only what the API says this person may do. Also moves cards for keyboard, screen reader and touch users. */
export function TaskActionsMenu({ task, onMove }: { task: Task; onMove: (status: TaskStatusKey) => void }) {
  const [dialog, setDialog] = useState<"edit" | "delete">();
  const { actions, statuses } = task.access;
  const canEdit = actions.includes("EDIT");
  const canDelete = actions.includes("DELETE");
  if (statuses.length === 0 && !canEdit && !canDelete) return null;
  const close = () => setDialog(undefined);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-xs" aria-label={`Actions for ${task.key}`} />}>
          <Ellipsis aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          {statuses.length > 0 && (
            <DropdownMenuGroup>
              <DropdownMenuLabel>Move to</DropdownMenuLabel>
              {statuses.map((status) => (
                <DropdownMenuItem key={status} onClick={() => onMove(status)}>
                  <StatusDot color={TASK_STATUS_META[status].color} />
                  {TASK_STATUS_META[status].label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          )}
          {statuses.length > 0 && (canEdit || canDelete) && <DropdownMenuSeparator />}
          {canEdit && <DropdownMenuItem onClick={() => setDialog("edit")}><Pencil aria-hidden />Edit</DropdownMenuItem>}
          {canDelete && <DropdownMenuItem variant="destructive" onClick={() => setDialog("delete")}><Trash2 aria-hidden />Move to trash</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog === "edit" && <EditTaskDialog taskId={task.id} onClose={close} />}
      {dialog === "delete" && <DeleteTaskDialog task={task} onClose={close} />}
    </>
  );
}
