// Form for creating and editing a task. Fields that the person may not change are left out.

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { type CreateTaskInput, TASK_PRIORITY_KEYS, TASK_STATUS_KEYS, TASK_TYPE_KEYS, type TaskDetails } from "@workly/shared";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { FormField, SelectField } from "@/components/shared/fields";
import { MultiSelect } from "@/components/shared/multi-select";
import { ProjectPicker } from "@/components/shared/search-picker";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormButtons, FormDialog } from "@/features/projects/form-dialog";
import { useFeatures, useMilestones } from "@/hooks/use-projects";
import { useCreateTask, useTask, useUpdateTask } from "@/hooks/use-tasks";
import { hoursToMinutes, minutesToHours } from "@/lib/effort";
import { pickChanged, showFieldErrors } from "@/lib/form-errors";
import { type Option, PRIORITY_OPTIONS, TASK_STATUS_OPTIONS, TASK_TYPE_OPTIONS } from "@/lib/task-meta";
import { usePermission } from "@/providers/session-provider";

import { useTeamOptions } from "./use-team-options";

const AUTOMATIC = "";

const taskFormSchema = z.object({
  title: z.string().trim().min(3, "Enter at least 3 characters").max(200, "Use 200 characters or fewer"),
  description: z.string().trim().max(5000, "Use 5,000 characters or fewer"),
  project: z.custom<Option>().optional().refine((project) => project !== undefined, "Choose a project"),
  type: z.enum(TASK_TYPE_KEYS),
  priority: z.enum(TASK_PRIORITY_KEYS),
  status: z.enum(TASK_STATUS_KEYS).or(z.literal(AUTOMATIC)),
  /** "feature:<id>", "milestone:<id>" or empty: a task has one or the other. */
  placement: z.string(),
  assigneeId: z.string(),
  collaboratorIds: z.array(z.string()),
  reviewerId: z.string(),
  startDate: z.string(),
  dueDate: z.string(),
  estimateHours: z.string().refine((hours) => {
    const minutes = hoursToMinutes(hours);
    return minutes === null || (minutes >= 1 && minutes <= 60_000);
  }, "Enter between 0.1 and 1,000 hours"),
});

type TaskFormValues = z.infer<typeof taskFormSchema>;

function toPlacement(task: TaskDetails | undefined): string {
  if (task?.feature) return `feature:${task.feature.id}`;
  return task?.milestone ? `milestone:${task.milestone.id}` : "";
}

/** The API replaces the feature with the milestone, and the other way round. */
export function readPlacement(placement: string): Pick<CreateTaskInput, "featureId" | "milestoneId"> {
  const [kind, id = null] = placement.split(":");
  if (kind === "feature") return { featureId: id };
  if (kind === "milestone") return { milestoneId: id };
  return { featureId: null, milestoneId: null };
}

interface TaskDialogProps {
  /** Leave out to create one. */
  task?: TaskDetails;
  /** Chosen in advance for a new task. */
  project?: Option;
  onClose: () => void;
}

/** Creates a task with everything in it, or edits its plan. People, dates and status have their own controls on the task's page. */
export function TaskDialog({ task, project, onClose }: TaskDialogProps) {
  const canCreate = usePermission("task:create");
  const canAssign = usePermission("task:assign");
  const isBugReport = !task && !canCreate;
  const create = useCreateTask();
  const update = useUpdateTask(task?.id ?? "", "Task updated");
  const { register, control, handleSubmit, setError, setValue, getValues, formState } = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: task?.title ?? "",
      description: task?.description ?? "",
      project: task ? { value: task.project.id, label: task.project.name } : project,
      type: task?.type ?? (isBugReport ? "BUG" : "TASK"),
      priority: task?.priority ?? "MEDIUM",
      status: AUTOMATIC,
      placement: toPlacement(task),
      assigneeId: "",
      collaboratorIds: [],
      reviewerId: "",
      startDate: task?.startDate ?? "",
      dueDate: "",
      estimateHours: minutesToHours(task?.estimateMinutes ?? null),
    },
  });
  const { errors, dirtyFields } = formState;
  const projectId = useWatch({ control, name: "project" })?.value;
  const assigneeId = useWatch({ control, name: "assigneeId" });
  const hasProject = projectId !== undefined;
  const { data: features = [] } = useFeatures(projectId ?? "", hasProject);
  const { data: milestones = [] } = useMilestones(projectId ?? "", hasProject);
  const team = useTeamOptions(!task && canAssign ? projectId : undefined);
  const people = [{ value: "", label: "Nobody yet" }, ...team];

  const onSubmit = handleSubmit((values) => {
    const options = {
      onSuccess: onClose,
      onError: (error: Error) => showFieldErrors(error, Object.keys(taskFormSchema.shape), setError),
    };
    const { title, description, type, priority } = values;
    const startDate = values.startDate || null;
    const estimateMinutes = hoursToMinutes(values.estimateHours);

    if (task) {
      const changes = {
        ...pickChanged({ title, description, type, priority, startDate }, dirtyFields),
        ...(dirtyFields.estimateHours && { estimateMinutes }),
        ...(dirtyFields.placement && readPlacement(values.placement)),
      };
      if (Object.keys(changes).length === 0) onClose();
      else update.mutate(changes, options);
      return;
    }
    if (!values.project) return;
    const report = { projectId: values.project.value, title, description, type, priority, ...readPlacement(values.placement) };
    if (isBugReport) {
      create.mutate(report, options);
      return;
    }
    create.mutate(
      {
        ...report,
        startDate,
        estimateMinutes,
        dueDate: values.dueDate || null,
        ...(values.status !== AUTOMATIC && { status: values.status }),
        assigneeId: values.assigneeId || null,
        reviewerId: values.reviewerId || null,
        collaboratorIds: values.collaboratorIds,
      },
      options,
    );
  });

  const heading = task ? `Edit ${task.key}` : isBugReport ? "Report a bug" : "New task";
  return (
    <FormDialog
      title={heading}
      description={isBugReport ? "Describe the problem. The project's leads plan and assign it." : task ? "Change what the task is about and how it is planned." : "Only a title and a project are required."}
      onClose={onClose}
    >
      <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4">
        <FormField label="Title" error={errors.title?.message}>
          {(field) => <Input {...field} {...register("title")} autoFocus />}
        </FormField>
        <FormField label="Description" error={errors.description?.message}>
          {(field) => <Textarea {...field} {...register("description")} rows={4} />}
        </FormField>
        {!task && (
          <FormField label="Project" error={errors.project?.message}>
            {({ id }) => (
              <Controller
                control={control}
                name="project"
                render={({ field }) => (
                  <ProjectPicker
                    id={id}
                    value={field.value}
                    onChange={(next) => {
                      field.onChange(next);
                      // Features, milestones and people belong to one project.
                      setValue("placement", "");
                      setValue("assigneeId", "");
                      setValue("collaboratorIds", []);
                      setValue("reviewerId", "");
                    }}
                  />
                )}
              />
            )}
          </FormField>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {!isBugReport && (
            <FormField label="Type">
              {({ id }) => (
                <Controller control={control} name="type" render={({ field }) => <SelectField id={id} label="Type" className="w-full" value={field.value} options={TASK_TYPE_OPTIONS} onChange={field.onChange} />} />
              )}
            </FormField>
          )}
          <FormField label="Priority">
            {({ id }) => (
              <Controller control={control} name="priority" render={({ field }) => <SelectField id={id} label="Priority" className="w-full" value={field.value} options={PRIORITY_OPTIONS} onChange={field.onChange} />} />
            )}
          </FormField>
          <FormField label="Feature or milestone" hint={hasProject ? undefined : "Choose a project first"}>
            {({ id }) => (
              <Controller
                control={control}
                name="placement"
                render={({ field }) => (
                  <SelectField
                    id={id}
                    label="Feature or milestone"
                    className="w-full"
                    disabled={!hasProject}
                    value={field.value}
                    options={[
                      { value: "", label: "None" },
                      ...features.map((feature) => ({ value: `feature:${feature.id}`, label: `Feature: ${feature.name}` })),
                      ...milestones.map((milestone) => ({ value: `milestone:${milestone.id}`, label: `Milestone: ${milestone.name}` })),
                    ]}
                    onChange={field.onChange}
                  />
                )}
              />
            )}
          </FormField>
          {!isBugReport && (
            <>
              <FormField label="Estimated effort (hours)" error={errors.estimateHours?.message}>
                {(field) => <Input {...field} type="number" min={0} step="any" inputMode="decimal" {...register("estimateHours")} />}
              </FormField>
              <FormField label="Start date" error={errors.startDate?.message}>
                {(field) => <Input {...field} type="date" {...register("startDate")} />}
              </FormField>
            </>
          )}
          {!task && !isBugReport && (
            <>
              <FormField label="Due date" error={errors.dueDate?.message}>
                {(field) => <Input {...field} type="date" {...register("dueDate")} />}
              </FormField>
              {canAssign && (
                <>
                  <FormField label="Assignee" error={errors.assigneeId?.message}>
                    {({ id }) => (
                      <Controller
                        control={control}
                        name="assigneeId"
                        render={({ field }) => (
                          <SelectField
                            id={id}
                            label="Assignee"
                            className="w-full"
                            disabled={!hasProject}
                            value={field.value}
                            options={people}
                            onChange={(next) => {
                              field.onChange(next);
                              setValue("collaboratorIds", getValues("collaboratorIds").filter((person) => person !== next));
                            }}
                          />
                        )}
                      />
                    )}
                  </FormField>
                  <FormField label="Reviewer or tester" error={errors.reviewerId?.message}>
                    {({ id }) => (
                      <Controller control={control} name="reviewerId" render={({ field }) => <SelectField id={id} label="Reviewer or tester" className="w-full" disabled={!hasProject} value={field.value} options={people} onChange={field.onChange} />} />
                    )}
                  </FormField>
                  <FormField label="Collaborators" error={errors.collaboratorIds?.message}>
                    {({ id }) => (
                      <Controller
                        control={control}
                        name="collaboratorIds"
                        render={({ field }) => (
                          <MultiSelect id={id} label="Collaborators" placeholder="Nobody" className="w-full max-w-none" selected={field.value} options={team.filter((person) => person.value !== assigneeId)} onChange={field.onChange} />
                        )}
                      />
                    )}
                  </FormField>
                </>
              )}
              <FormField label="Status" error={errors.status?.message} hint="Automatic means Assigned when someone is chosen, otherwise Backlog">
                {({ id }) => (
                  <Controller
                    control={control}
                    name="status"
                    render={({ field }) => <SelectField id={id} label="Status" className="w-full" value={field.value} options={[{ value: AUTOMATIC, label: "Automatic" }, ...TASK_STATUS_OPTIONS]} onChange={field.onChange} />}
                  />
                )}
              </FormField>
            </>
          )}
        </div>
        <FormButtons label={task ? "Save changes" : isBugReport ? "Report bug" : "Create task"} isPending={create.isPending || update.isPending} onCancel={onClose} />
      </form>
    </FormDialog>
  );
}

/** For lists, which do not carry the description and the plan. */
export function EditTaskDialog({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const { data: task, error, refetch } = useTask(taskId);
  if (task) return <TaskDialog task={task} onClose={onClose} />;
  return (
    <FormDialog title="Edit task" description="Change what the task is about and how it is planned." onClose={onClose}>
      {error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows />}
    </FormDialog>
  );
}
