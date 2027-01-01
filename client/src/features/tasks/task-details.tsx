// Page of one task: fields, status, subtasks, comments, files and activity.

"use client";

import { formatEffort, type TaskDetails as Details } from "@workly/shared";
import { CalendarClock, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";

import { ActivityFeed } from "@/components/shared/activity-feed";
import { PriorityLabel, TaskStatusBadge } from "@/components/shared/badges";
import { RemainingDays } from "@/components/shared/due-date";
import { FormField, SelectField } from "@/components/shared/fields";
import { MultiSelect } from "@/components/shared/multi-select";
import { Panel } from "@/components/shared/page";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { UserLine } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormButtons, FormDialog } from "@/features/projects/form-dialog";
import { useTask, useTaskActivity, useUpdateTask } from "@/hooks/use-tasks";
import { formatDate, formatDateTime } from "@/lib/dates";
import { isClosedTask, PRIORITY_OPTIONS, TASK_STATUS_OPTIONS, TASK_TYPE_LABELS } from "@/lib/task-meta";

import { DeleteTaskDialog } from "./task-actions";
import { TaskAttachments } from "./task-attachments";
import { TaskComments } from "./task-comments";
import { TaskDependencies } from "./task-dependencies";
import { TaskDialog } from "./task-dialog";
import { TaskSubtasks } from "./task-subtasks";
import { TaskTime } from "./task-time";
import { useTeamOptions, withCurrent } from "./use-team-options";

function Property({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

const None = ({ children = "None" }: { children?: ReactNode }) => <p className="text-muted-foreground">{children}</p>;

function DueDateDialog({ task, onClose }: { task: Details; onClose: () => void }) {
  const update = useUpdateTask(task.id, "Due date changed");
  const [dueDate, setDueDate] = useState(task.dueDate ?? "");
  const [reason, setReason] = useState("");
  const isUnchanged = dueDate === (task.dueDate ?? "");
  const reasonText = reason.trim();
  const isReasonShort = reasonText.length > 0 && reasonText.length < 3;
  return (
    <FormDialog title="Change the due date" description="The previous date stays in the project's deadline history." onClose={onClose}>
      <form
        className="space-y-4"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          update.mutate({ dueDate: dueDate || null, ...(reasonText && { reason: reasonText }) }, { onSuccess: onClose });
        }}
      >
        <FormField label="Due date" hint="Leave empty for no due date">
          {(field) => <Input {...field} type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} autoFocus />}
        </FormField>
        <FormField label="Reason (optional)" error={isReasonShort ? "Enter at least 3 characters" : undefined}>
          {(field) => <Input {...field} value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />}
        </FormField>
        <FormButtons label="Save date" isPending={update.isPending} isDisabled={isUnchanged || isReasonShort} onCancel={onClose} />
      </form>
    </FormDialog>
  );
}

function TaskPeople({ task }: { task: Details }) {
  const canAssign = task.access.actions.includes("ASSIGN");
  const update = useUpdateTask(task.id);
  const team = useTeamOptions(canAssign ? task.project.id : undefined);
  const { assignee, reviewer, collaborators } = task;

  if (!canAssign) {
    return (
      <>
        <Property label="Assignee">{assignee ? <UserLine user={assignee} /> : <None>Unassigned</None>}</Property>
        <Property label="Collaborators">
          {collaborators.length > 0 ? <div className="space-y-2">{collaborators.map((person) => <UserLine key={person.id} user={person} />)}</div> : <None />}
        </Property>
        <Property label="Reviewer or tester">{reviewer ? <UserLine user={reviewer} /> : <None />}</Property>
      </>
    );
  }
  const collaboratorOptions = withCurrent(team, collaborators).filter((person) => person.value !== assignee?.id);
  return (
    <>
      <Property label="Assignee">
        <SelectField
          label="Assignee"
          className="w-full"
          value={assignee?.id ?? ""}
          disabled={update.isPending}
          options={[{ value: "", label: "Unassigned" }, ...withCurrent(team, assignee ? [assignee] : [])]}
          onChange={(id) => update.mutate({ assigneeId: id || null })}
        />
      </Property>
      <Property label="Collaborators">
        <MultiSelect
          label="Collaborators"
          placeholder="None"
          className="w-full max-w-none"
          selected={collaborators.map((person) => person.id)}
          options={collaboratorOptions}
          onChange={(collaboratorIds) => update.mutate({ collaboratorIds })}
        />
      </Property>
      <Property label="Reviewer or tester">
        <SelectField
          label="Reviewer or tester"
          className="w-full"
          value={reviewer?.id ?? ""}
          disabled={update.isPending}
          options={[{ value: "", label: "None" }, ...withCurrent(team, reviewer ? [reviewer] : [])]}
          onChange={(id) => update.mutate({ reviewerId: id || null })}
        />
      </Property>
    </>
  );
}

function TaskProperties({ task }: { task: Details }) {
  const router = useRouter();
  const update = useUpdateTask(task.id);
  const [dialog, setDialog] = useState<"dueDate" | "delete">();
  const close = () => setDialog(undefined);
  const { actions, statuses } = task.access;

  return (
    <Panel className="h-fit">
      <div className="space-y-4 p-4 text-sm">
        <Property label="Status">
          {statuses.length > 0 ? (
            <SelectField
              label="Status"
              className="w-full"
              value={task.status}
              disabled={update.isPending}
              options={TASK_STATUS_OPTIONS.filter(({ value }) => value === task.status || statuses.includes(value))}
              onChange={(status) => update.mutate({ status })}
            />
          ) : (
            <TaskStatusBadge status={task.status} />
          )}
          {task.openBlockerCount > 0 && !isClosedTask(task.status) && (
            <p className="text-xs text-muted-foreground">Cannot be completed before the tasks that block it.</p>
          )}
          {task.completedAt && <p className="text-xs text-muted-foreground">Completed on {formatDateTime(task.completedAt)}</p>}
        </Property>
        <Property label="Priority">
          {actions.includes("EDIT") ? (
            <SelectField label="Priority" className="w-full" value={task.priority} disabled={update.isPending} options={PRIORITY_OPTIONS} onChange={(priority) => update.mutate({ priority })} />
          ) : (
            <PriorityLabel priority={task.priority} />
          )}
        </Property>
        <Property label="Due date">
          <div className="flex items-center justify-between gap-2">
            <div>
              {task.dueDate ? <p>{formatDate(task.dueDate)}</p> : <None>No due date</None>}
              {task.dueDate && !isClosedTask(task.status) && <RemainingDays date={task.dueDate} />}
            </div>
            {actions.includes("SET_DEADLINE") && (
              <Button variant="outline" size="sm" aria-label="Change due date" onClick={() => setDialog("dueDate")}><CalendarClock aria-hidden />Change</Button>
            )}
          </div>
          {task.originalDueDate && task.originalDueDate !== task.dueDate && (
            <p className="text-xs text-muted-foreground">Originally {formatDate(task.originalDueDate)}</p>
          )}
        </Property>
        <TaskPeople task={task} />
        <Property label="Created">
          <p>{task.createdBy.name}</p>
          <p className="text-xs text-muted-foreground">{formatDateTime(task.createdAt)}</p>
        </Property>
        <Property label="Last updated">
          <p>{task.updatedBy.name}</p>
          <p className="text-xs text-muted-foreground">{formatDateTime(task.updatedAt)}</p>
        </Property>
        {actions.includes("DELETE") && (
          <Button variant="destructive" className="w-full" onClick={() => setDialog("delete")}><Trash2 aria-hidden />Move to trash</Button>
        )}
      </div>
      {dialog === "dueDate" && <DueDateDialog task={task} onClose={close} />}
      {dialog === "delete" && <DeleteTaskDialog task={task} onClose={close} onDeleted={() => router.push("/tasks")} />}
    </Panel>
  );
}

function TaskSummary({ task }: { task: Details }) {
  const [isEditing, setIsEditing] = useState(false);
  return (
    <Panel>
      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="mb-1.5 text-xs text-muted-foreground"><span className="font-mono">{task.key}</span> · {TASK_TYPE_LABELS[task.type]}</p>
            <h1 className="text-xl leading-tight font-semibold tracking-tight text-balance break-words">{task.title}</h1>
          </div>
          {task.access.actions.includes("EDIT") && <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}><Pencil aria-hidden />Edit</Button>}
        </div>
        {task.project.isArchived && (
          <p role="status" className="rounded-lg border bg-muted px-3 py-2 text-sm">The project is archived. This task can be read, but not changed.</p>
        )}
        <p className="max-w-prose text-sm leading-relaxed break-words whitespace-pre-line">
          {task.description || <span className="text-muted-foreground">No description yet.</span>}
        </p>
        <div className="grid gap-4 border-t pt-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <Property label="Project"><Link href={`/projects/${task.project.id}`} className="font-medium hover:text-primary hover:underline">{task.project.name}</Link></Property>
          <Property label="Feature">{task.feature ? <p>{task.feature.name}</p> : <None />}</Property>
          <Property label="Milestone">{task.milestone ? <p>{task.milestone.name}</p> : <None />}</Property>
          <Property label="Start date">{task.startDate ? <p>{formatDate(task.startDate)}</p> : <None>Not set</None>}</Property>
          <Property label="Estimated effort">{task.estimateMinutes ? <p>{formatEffort(task.estimateMinutes)}</p> : <None>Not set</None>}</Property>
        </div>
      </div>
      {isEditing && <TaskDialog task={task} onClose={() => setIsEditing(false)} />}
    </Panel>
  );
}

function TaskActivityPanel({ taskId }: { taskId: string }) {
  const [page, setPage] = useState(1);
  return <ActivityFeed title="Activity" query={useTaskActivity(taskId, page)} onPageChange={setPage} />;
}

export function TaskDetails() {
  const { taskId } = useParams<{ taskId: string }>();
  const { data: task, error, refetch } = useTask(taskId);

  // Checked first so that moving a task to the trash does not flash an error before leaving.
  if (!task) {
    return <Panel>{error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows rows={8} />}</Panel>;
  }

  return (
    // The key resets pages and open dialogs when switching to another task.
    <div key={task.id} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0 space-y-5">
        <TaskSummary task={task} />
        <TaskSubtasks task={task} />
        <TaskDependencies task={task} />
        <TaskTime task={task} />
        <TaskAttachments task={task} />
        <TaskComments task={task} />
        <TaskActivityPanel taskId={task.id} />
      </div>
      <TaskProperties task={task} />
    </div>
  );
}
