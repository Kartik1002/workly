// Form for creating and editing a project.

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { createProjectInputSchema, type Project, PROJECT_STATUS_KEYS, TASK_PRIORITY_KEYS, type UpdateProjectInput } from "@workly/shared";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { FormField, SelectField } from "@/components/shared/fields";
import { EmployeePicker } from "@/components/shared/search-picker";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useEmployees } from "@/hooks/use-employees";
import { useCreateProject, useUpdateProject } from "@/hooks/use-projects";
import { today } from "@/lib/dates";
import { pickChanged, showFieldErrors } from "@/lib/form-errors";
import { type Option, PRIORITY_OPTIONS, PROJECT_STATUS_OPTIONS, toOptions } from "@/lib/task-meta";
import { useCurrentUser } from "@/providers/session-provider";

import { FormButtons, FormDialog } from "./form-dialog";

const rules = createProjectInputSchema.shape;

/** The API's own rules, with every control present. An empty forecast means none. */
const projectFormSchema = z
  .object({
    name: rules.name,
    key: rules.key,
    client: rules.client,
    description: z.string().trim().max(5000, "Use 5,000 characters or fewer"),
    status: z.enum(PROJECT_STATUS_KEYS),
    priority: z.enum(TASK_PRIORITY_KEYS),
    managerId: z.string().min(1, "Choose a manager"),
    startDate: rules.startDate,
    endDate: rules.endDate,
    forecastDate: z.string(),
  })
  // Dates are YYYY-MM-DD, so comparing them as text also compares them as dates.
  .refine((values) => values.endDate >= values.startDate, {
    path: ["endDate"],
    error: "The delivery date must be on or after the start date",
  })
  .refine((values) => !values.forecastDate || values.forecastDate >= values.startDate, {
    path: ["forecastDate"],
    error: "The forecast must be on or after the start date",
  });

type FormValues = z.infer<typeof projectFormSchema>;

interface ProjectFormProps {
  project?: Project;
  managers: Option[];
  onDone: () => void;
}

function ProjectForm({ project, managers, onDone }: ProjectFormProps) {
  const router = useRouter();
  const currentUser = useCurrentUser();
  const create = useCreateProject();
  const update = useUpdateProject(project?.id ?? "");
  const [members, setMembers] = useState<Option[]>([]);
  const { register, control, handleSubmit, setError, formState } = useForm<FormValues>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: {
      name: project?.name ?? "",
      key: project?.key ?? "",
      client: project?.client ?? "",
      description: project?.description ?? "",
      status: project?.status ?? "PLANNING",
      priority: project?.priority ?? "MEDIUM",
      managerId: project?.manager.id ?? (managers.some(({ value }) => value === currentUser.id) ? currentUser.id : ""),
      startDate: project?.startDate ?? today(),
      endDate: project?.endDate ?? "",
      forecastDate: project?.forecastDate ?? "",
    },
  });
  const { errors, dirtyFields } = formState;
  const onError = (error: Error) => showFieldErrors(error, Object.keys(projectFormSchema.shape), setError);

  const onSubmit = handleSubmit(({ forecastDate, ...values }) => {
    if (!project) {
      create.mutate(
        { ...values, forecastDate: forecastDate || null, members: members.map(({ value }) => ({ userId: value })) },
        {
          onError,
          onSuccess: ({ id }) => {
            onDone();
            router.push(`/projects/${id}`);
          },
        },
      );
      return;
    }
    const { name, client, description, status, priority, managerId, startDate } = values;
    const changes: UpdateProjectInput = pickChanged({ name, client, description, status, priority, managerId, startDate }, dirtyFields);
    if (Object.keys(changes).length === 0) onDone();
    else update.mutate(changes, { onError, onSuccess: onDone });
  });

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
        <FormField label="Name" error={errors.name?.message}>
          {(field) => <Input {...field} {...register("name")} autoFocus />}
        </FormField>
        <FormField label="Key" error={errors.key?.message} hint={project ? "Cannot be changed" : "Prefix for tasks"}>
          {(field) => <Input {...field} {...register("key")} readOnly={project !== undefined} maxLength={10} className="font-mono uppercase read-only:text-muted-foreground" />}
        </FormField>
      </div>
      <FormField label="Client" error={errors.client?.message}>
        {(field) => <Input {...field} {...register("client")} />}
      </FormField>
      <FormField label="Description" error={errors.description?.message}>
        {(field) => <Textarea {...field} {...register("description")} rows={3} />}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Project manager" error={errors.managerId?.message}>
          {({ id }) => (
            <Controller
              control={control}
              name="managerId"
              render={({ field }) => (
                <SelectField id={id} label="Project manager" className="w-full" value={field.value} options={[...(field.value ? [] : [{ value: "", label: "Choose a manager" }]), ...managers]} onChange={field.onChange} />
              )}
            />
          )}
        </FormField>
        <FormField label="Priority">
          {({ id }) => (
            <Controller
              control={control}
              name="priority"
              render={({ field }) => <SelectField id={id} label="Priority" className="w-full" value={field.value} options={PRIORITY_OPTIONS} onChange={field.onChange} />}
            />
          )}
        </FormField>
        <FormField label="Status">
          {({ id }) => (
            <Controller
              control={control}
              name="status"
              render={({ field }) => <SelectField id={id} label="Status" className="w-full" value={field.value} options={PROJECT_STATUS_OPTIONS} onChange={field.onChange} />}
            />
          )}
        </FormField>
        <FormField label="Start date" error={errors.startDate?.message}>
          {(field) => <Input {...field} type="date" {...register("startDate")} />}
        </FormField>
        {!project && (
          <>
            <FormField label="Delivery date" error={errors.endDate?.message} hint="Agreed with the client">
              {(field) => <Input {...field} type="date" {...register("endDate")} />}
            </FormField>
            <FormField label="Forecast delivery" error={errors.forecastDate?.message} hint="Only if you expect another date">
              {(field) => <Input {...field} type="date" {...register("forecastDate")} />}
            </FormField>
          </>
        )}
      </div>
      {!project && (
        <FormField label="Team members" hint="The manager is added automatically. Set roles afterwards, on the Team tab.">
          {({ id }) => <EmployeePicker id={id} selected={members} onChange={setMembers} />}
        </FormField>
      )}
      <FormButtons label={project ? "Save changes" : "Create project"} isPending={create.isPending || update.isPending} onCancel={onDone} />
    </form>
  );
}

/** Loads the possible managers first, so the form never opens with an empty list. */
export function ProjectDialog({ project, onClose }: { project?: Project; onClose: () => void }) {
  const { data, error, refetch } = useEmployees({ permission: "project:update", status: "ACTIVE", pageSize: 100 });
  const managers = toOptions(data?.items ?? []);
  // The current manager may have been deactivated or given another role.
  if (project && !managers.some(({ value }) => value === project.manager.id)) {
    managers.unshift({ value: project.manager.id, label: project.manager.name });
  }

  return (
    <FormDialog
      title={project ? "Edit project" : "New project"}
      description={project ? "Delivery dates have their own form, because each change needs a reason." : "Set the client, dates and team."}
      onClose={onClose}
    >
      {data ? (
        <ProjectForm project={project} managers={managers} onDone={onClose} />
      ) : error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <LoadingRows rows={6} />
      )}
    </FormDialog>
  );
}

export function CreateProjectButton() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setIsOpen(true)}><Plus aria-hidden />New project</Button>
      {isOpen && <ProjectDialog onClose={() => setIsOpen(false)} />}
    </>
  );
}
