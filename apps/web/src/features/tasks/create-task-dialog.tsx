"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { FormField, SelectField } from "@/components/shared/fields";
import { PeoplePicker } from "@/components/shared/people-picker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useSampleProjects } from "@/hooks/use-sample-data";
import { useCreateTask } from "@/hooks/use-tasks";
import { PRIORITY_OPTIONS, TASK_STATUS_OPTIONS } from "@/lib/task-meta";
import { useCurrentUser } from "@/providers/session-provider";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/types/task";

const taskFormSchema = z.object({
  title: z.string().trim().min(3, "Enter at least 3 characters").max(120, "Use 120 characters or fewer"),
  description: z.string().trim().max(2000, "Use 2,000 characters or fewer"),
  projectId: z.string().min(1, "Choose a project"),
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES),
  assigneeIds: z.array(z.string()),
  dueDate: z.string(),
});

type TaskFormValues = z.infer<typeof taskFormSchema>;

function TaskForm({ projectId, onDone }: { projectId?: string; onDone: () => void }) {
  const { data: projects = [] } = useSampleProjects();
  const createTask = useCreateTask();
  const { register, control, handleSubmit, formState } = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: "",
      description: "",
      projectId: projectId ?? "",
      status: "BACKLOG",
      priority: "MEDIUM",
      assigneeIds: [],
      dueDate: "",
    },
  });
  const { errors } = formState;

  const onSubmit = handleSubmit((values) => {
    createTask.mutate({ ...values, dueDate: values.dueDate || null }, { onSuccess: onDone });
  });

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4">
      <FormField label="Title" error={errors.title?.message}>
        {(field) => <Input {...field} {...register("title")} autoFocus />}
      </FormField>
      <FormField label="Description" error={errors.description?.message}>
        {(field) => <Textarea {...field} {...register("description")} rows={3} />}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Project" error={errors.projectId?.message}>
          {({ id }) => (
            <Controller
              control={control}
              name="projectId"
              render={({ field }) => (
                <SelectField
                  id={id}
                  label="Project"
                  className="w-full"
                  value={field.value}
                  options={[{ value: "", label: "Choose a project" }, ...projects.map((project) => ({ value: project.id, label: project.name }))]}
                  onChange={field.onChange}
                />
              )}
            />
          )}
        </FormField>
        <FormField label="Due date">{(field) => <Input {...field} type="date" {...register("dueDate")} />}</FormField>
        <FormField label="Status">
          {({ id }) => (
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <SelectField id={id} label="Status" className="w-full" value={field.value} options={TASK_STATUS_OPTIONS} onChange={field.onChange} />
              )}
            />
          )}
        </FormField>
        <FormField label="Priority">
          {({ id }) => (
            <Controller
              control={control}
              name="priority"
              render={({ field }) => (
                <SelectField id={id} label="Priority" className="w-full" value={field.value} options={PRIORITY_OPTIONS} onChange={field.onChange} />
              )}
            />
          )}
        </FormField>
      </div>
      <FormField label="Assignees">
        {({ id }) => (
          <Controller
            control={control}
            name="assigneeIds"
            render={({ field }) => <PeoplePicker id={id} label="Assignees" selectedIds={field.value} onChange={field.onChange} />}
          />
        )}
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
        <Button type="submit" disabled={createTask.isPending}>{createTask.isPending ? "Creating…" : "Create task"}</Button>
      </DialogFooter>
    </form>
  );
}

export function NewTaskButton({ projectId }: { projectId?: string }) {
  const { permissions } = useCurrentUser();
  const [isOpen, setIsOpen] = useState(false);

  if (!permissions.includes("task:create") && !permissions.includes("bug:report")) return null;

  return (
    <>
      <Button onClick={() => setIsOpen(true)} aria-label="New task">
        <Plus aria-hidden />
        <span className="hidden sm:inline">New task</span>
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New task</DialogTitle>
            <DialogDescription>Only a title and a project are required.</DialogDescription>
          </DialogHeader>
          <TaskForm projectId={projectId} onDone={() => setIsOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
