"use client";

import { Trash2 } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { SelectField } from "@/components/shared/fields";
import { Panel } from "@/components/shared/page";
import { PeoplePicker } from "@/components/shared/people-picker";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useMoveTaskToTrash, useTask, useUpdateTask } from "@/hooks/use-tasks";
import { formatDateTime } from "@/lib/dates";
import { PRIORITY_OPTIONS, TASK_STATUS_OPTIONS } from "@/lib/task-meta";
import type { TaskDetail } from "@/types/task";
import { RemainingDays } from "@/components/shared/due-date";
import Link from "next/link";

import { ActivityList } from "./activity-list";
import { TaskAttachments } from "./task-attachments";
import { TaskComments } from "./task-comments";
import { TaskSubtasks } from "./task-subtasks";

function TaskHeading({ task }: { task: TaskDetail }) {
  const updateTask = useUpdateTask(task.id);
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);

  const startEditing = () => {
    setTitle(task.title);
    setDescription(task.description);
    setIsEditing(true);
  };

  if (!isEditing) {
    return (
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-xl leading-tight font-semibold tracking-tight text-balance">{task.title}</h1>
          <Button variant="outline" size="sm" onClick={startEditing}>Edit</Button>
        </div>
        <p className="max-w-prose text-sm leading-relaxed whitespace-pre-line">
          {task.description || <span className="text-muted-foreground">No description yet.</span>}
        </p>
      </div>
    );
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        updateTask.mutate({ title: title.trim(), description: description.trim() }, { onSuccess: () => setIsEditing(false) });
      }}
    >
      <Input aria-label="Title" value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)} autoFocus />
      <Textarea aria-label="Description" value={description} maxLength={2000} rows={5} onChange={(event) => setDescription(event.target.value)} />
      <div className="flex gap-2">
        <Button type="submit" disabled={title.trim().length < 3 || updateTask.isPending}>Save</Button>
        <Button type="button" variant="outline" onClick={() => setIsEditing(false)}>Cancel</Button>
      </div>
    </form>
  );
}

function Property({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

function TaskProperties({ task }: { task: TaskDetail }) {
  const router = useRouter();
  const updateTask = useUpdateTask(task.id);
  const moveToTrash = useMoveTaskToTrash();
  const [isConfirming, setIsConfirming] = useState(false);

  return (
    <Panel className="h-fit">
      <div className="space-y-4 p-4 text-sm">
        <Property label="Status">
          <SelectField label="Status" className="w-full" value={task.status} options={TASK_STATUS_OPTIONS} onChange={(status) => updateTask.mutate({ status })} />
        </Property>
        <Property label="Priority">
          <SelectField label="Priority" className="w-full" value={task.priority} options={PRIORITY_OPTIONS} onChange={(priority) => updateTask.mutate({ priority })} />
        </Property>
        <Property label="Due date">
          <Input
            type="date"
            aria-label="Due date"
            className="bg-card"
            value={task.dueDate ?? ""}
            onChange={(event) => updateTask.mutate({ dueDate: event.target.value || null })}
          />
          {task.dueDate && task.status !== "COMPLETED" && <RemainingDays date={task.dueDate} />}
        </Property>
        <Property label="Assignees">
          <PeoplePicker
            label="Assignees"
            emptyLabel="Unassigned"
            selectedIds={task.assignees.map((user) => user.id)}
            onChange={(assigneeIds) => updateTask.mutate({ assigneeIds })}
          />
        </Property>
        <Property label="Collaborators">
          <PeoplePicker
            label="Collaborators"
            emptyLabel="No collaborators"
            selectedIds={task.collaborators.map((user) => user.id)}
            onChange={(collaboratorIds) => updateTask.mutate({ collaboratorIds })}
          />
        </Property>
        <Property label="Project">
          <Link href={`/projects/${task.project.id}`} className="font-medium hover:text-primary">{task.project.name}</Link>
        </Property>
        <Property label="Created">
          <p>{task.createdBy.name}</p>
          <p className="text-xs text-muted-foreground">{formatDateTime(task.createdAt)}</p>
        </Property>
        <Button variant="destructive" className="w-full" onClick={() => setIsConfirming(true)}>
          <Trash2 aria-hidden />
          Move to trash
        </Button>
      </div>
      <ConfirmDialog
        open={isConfirming}
        onOpenChange={setIsConfirming}
        title={`Move ${task.key} to trash?`}
        description="You can restore it from the trash for 30 days."
        confirmLabel="Move to trash"
        isPending={moveToTrash.isPending}
        onConfirm={() => moveToTrash.mutate(task.id, { onSuccess: () => router.push("/tasks") })}
      />
    </Panel>
  );
}

export function TaskDetails() {
  const { taskId } = useParams<{ taskId: string }>();
  const { data: task, error, refetch } = useTask(taskId);

  // Checked first so that moving a task to the trash does not flash an error before leaving.
  if (!task) {
    return <Panel>{error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows rows={8} />}</Panel>;
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="space-y-5">
        <Panel>
          <div className="p-4 sm:p-5">
            <p className="mb-2 font-mono text-xs text-muted-foreground">{task.key}</p>
            <TaskHeading task={task} />
          </div>
        </Panel>
        <TaskSubtasks task={task} />
        <TaskAttachments task={task} />
        <Panel>
          <Tabs defaultValue="comments" className="p-4">
            <TabsList>
              <TabsTrigger value="comments">Comments ({task.commentCount})</TabsTrigger>
              <TabsTrigger value="activity">Activity</TabsTrigger>
            </TabsList>
            <TabsContent value="comments" className="pt-3"><TaskComments task={task} /></TabsContent>
            <TabsContent value="activity" className="pt-3"><ActivityList activity={task.activity} /></TabsContent>
          </Tabs>
        </Panel>
      </div>
      <TaskProperties task={task} />
    </div>
  );
}
