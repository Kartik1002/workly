// Form for a milestone.

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { DELIVERY_STATUS_KEYS, type Milestone, type Person } from "@workly/shared";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { FormField, SelectField } from "@/components/shared/fields";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useCreateMilestone, useUpdateMilestone } from "@/hooks/use-projects";
import { today } from "@/lib/dates";
import { pickChanged, showFieldErrors } from "@/lib/form-errors";
import { DELIVERY_STATUS_OPTIONS, toOptions } from "@/lib/task-meta";

import { FormButtons, FormDialog } from "./form-dialog";

/** Empty text means "none". The API has the final say on every rule. */
const milestoneFormSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters").max(160, "Use 160 characters or fewer"),
  description: z.string().trim().max(5000, "Use 5,000 characters or fewer"),
  status: z.enum(DELIVERY_STATUS_KEYS),
  ownerId: z.string(),
  startDate: z.string(),
  dueDate: z.iso.date("Enter a date"),
  completedOn: z.string(),
  reason: z.string().trim().max(500, "Use 500 characters or fewer"),
});

interface MilestoneDialogProps {
  projectId: string;
  team: Person[];
  milestone?: Milestone;
  onClose: () => void;
}

export function MilestoneDialog({ projectId, team, milestone, onClose }: MilestoneDialogProps) {
  const create = useCreateMilestone(projectId);
  const update = useUpdateMilestone(projectId, milestone?.id ?? "");
  const { register, control, handleSubmit, setError, formState } = useForm<z.infer<typeof milestoneFormSchema>>({
    resolver: zodResolver(milestoneFormSchema),
    defaultValues: {
      name: milestone?.name ?? "",
      description: milestone?.description ?? "",
      status: milestone?.status ?? "PLANNED",
      ownerId: milestone?.owner?.id ?? "",
      startDate: milestone?.startDate ?? "",
      dueDate: milestone?.dueDate ?? "",
      completedOn: milestone?.completedOn ?? "",
      reason: "",
    },
  });
  const { errors, dirtyFields } = formState;
  const isCompleted = useWatch({ control, name: "status" }) === "COMPLETED";
  const isDateRevised = milestone !== undefined && dirtyFields.dueDate === true;

  const onSubmit = handleSubmit(({ completedOn, reason, ...values }) => {
    const options = {
      onSuccess: onClose,
      onError: (error: Error) => showFieldErrors(error, Object.keys(milestoneFormSchema.shape), setError),
    };
    const input = {
      ...values,
      description: values.description || null,
      ownerId: values.ownerId || null,
      startDate: values.startDate || null,
    };
    // Left empty, the API uses today.
    const completion = isCompleted && completedOn ? { completedOn } : {};
    if (!milestone) {
      create.mutate({ ...input, ...completion }, options);
      return;
    }
    const changes = { ...pickChanged(input, dirtyFields), ...(dirtyFields.completedOn ? completion : {}) };
    if (Object.keys(changes).length === 0) onClose();
    else update.mutate({ ...changes, ...(isDateRevised && reason ? { reason } : {}) }, options);
  });

  return (
    <FormDialog
      title={milestone ? "Edit milestone" : "Add milestone"}
      description="A dated checkpoint. Features and tasks can lead to it."
      onClose={onClose}
    >
      <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4">
        <FormField label="Title" error={errors.name?.message}>
          {(field) => <Input {...field} {...register("name")} autoFocus />}
        </FormField>
        <FormField label="Description" error={errors.description?.message}>
          {(field) => <Textarea {...field} {...register("description")} rows={2} />}
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Owner" error={errors.ownerId?.message}>
            {({ id }) => (
              <Controller
                control={control}
                name="ownerId"
                render={({ field }) => <SelectField id={id} label="Owner" className="w-full" value={field.value} options={[{ value: "", label: "Nobody" }, ...toOptions(team)]} onChange={field.onChange} />}
              />
            )}
          </FormField>
          <FormField label="Status">
            {({ id }) => (
              <Controller
                control={control}
                name="status"
                render={({ field }) => <SelectField id={id} label="Status" className="w-full" value={field.value} options={DELIVERY_STATUS_OPTIONS} onChange={field.onChange} />}
              />
            )}
          </FormField>
          <FormField label="Planned start" error={errors.startDate?.message}>
            {(field) => <Input {...field} type="date" {...register("startDate")} />}
          </FormField>
          <FormField label="Due date" error={errors.dueDate?.message}>
            {(field) => <Input {...field} type="date" {...register("dueDate")} />}
          </FormField>
          {isCompleted && (
            <FormField label="Completion date" error={errors.completedOn?.message} hint="Empty means today">
              {(field) => <Input {...field} type="date" max={today()} {...register("completedOn")} />}
            </FormField>
          )}
        </div>
        {isDateRevised && (
          <FormField label="Reason for the new due date" error={errors.reason?.message}>
            {(field) => <Input {...field} {...register("reason")} maxLength={500} />}
          </FormField>
        )}
        <FormButtons label={milestone ? "Save changes" : "Add milestone"} isPending={create.isPending || update.isPending} onCancel={onClose} />
      </form>
    </FormDialog>
  );
}
