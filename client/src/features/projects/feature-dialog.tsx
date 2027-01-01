// Form for a deliverable and the tasks that build it.

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { DELIVERY_STATUS_KEYS, type Feature, type NamedItem } from "@workly/shared";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { FormField, SelectField } from "@/components/shared/fields";
import { ProjectTaskPicker } from "@/components/shared/search-picker";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useCreateFeature, useUpdateFeature } from "@/hooks/use-projects";
import { pickChanged, showFieldErrors } from "@/lib/form-errors";
import { DELIVERY_STATUS_OPTIONS, toOptions } from "@/lib/task-meta";

import { FormButtons, FormDialog } from "./form-dialog";

const featureFormSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters").max(160, "Use 160 characters or fewer"),
  description: z.string().trim().max(5000, "Use 5,000 characters or fewer"),
  status: z.enum(DELIVERY_STATUS_KEYS),
  milestoneId: z.string(),
  taskIds: z.array(z.object({ value: z.string(), label: z.string() })),
});

interface FeatureDialogProps {
  projectId: string;
  milestones: NamedItem[];
  feature?: Feature;
  onClose: () => void;
}

export function FeatureDialog({ projectId, milestones, feature, onClose }: FeatureDialogProps) {
  const create = useCreateFeature(projectId);
  const update = useUpdateFeature(projectId, feature?.id ?? "");
  const { register, control, handleSubmit, setError, formState } = useForm<z.infer<typeof featureFormSchema>>({
    resolver: zodResolver(featureFormSchema),
    defaultValues: {
      name: feature?.name ?? "",
      description: feature?.description ?? "",
      status: feature?.status ?? "PLANNED",
      milestoneId: feature?.milestone?.id ?? "",
      taskIds: feature?.tasks.map((task) => ({ value: task.id, label: `${task.key} ${task.title}` })) ?? [],
    },
  });
  const { errors, dirtyFields } = formState;

  const onSubmit = handleSubmit((values) => {
    const options = {
      onSuccess: onClose,
      onError: (error: Error) => showFieldErrors(error, Object.keys(featureFormSchema.shape), setError),
    };
    const input = {
      ...values,
      description: values.description || null,
      milestoneId: values.milestoneId || null,
      taskIds: values.taskIds.map((task) => task.value),
    };
    if (!feature) {
      create.mutate(input, options);
      return;
    }
    const changes = pickChanged(input, dirtyFields);
    if (Object.keys(changes).length === 0) onClose();
    else update.mutate(changes, options);
  });

  return (
    <FormDialog title={feature ? "Edit feature" : "Add feature"} description="Something the client receives, built through one or more tasks." onClose={onClose}>
      <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4">
        <FormField label="Name" error={errors.name?.message}>
          {(field) => <Input {...field} {...register("name")} autoFocus />}
        </FormField>
        <FormField label="Description" error={errors.description?.message} hint="Clients in this project can read it">
          {(field) => <Textarea {...field} {...register("description")} rows={3} />}
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Milestone" error={errors.milestoneId?.message}>
            {({ id }) => (
              <Controller
                control={control}
                name="milestoneId"
                render={({ field }) => <SelectField id={id} label="Milestone" className="w-full" value={field.value} options={[{ value: "", label: "None" }, ...toOptions(milestones)]} onChange={field.onChange} />}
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
        </div>
        <FormField label="Tasks" error={errors.taskIds?.message} hint="A task belongs to one feature. Choosing it here moves it from its current one.">
          {({ id }) => (
            <Controller
              control={control}
              name="taskIds"
              render={({ field }) => <ProjectTaskPicker id={id} projectId={projectId} selected={field.value} onChange={field.onChange} />}
            />
          )}
        </FormField>
        <FormButtons label={feature ? "Save changes" : "Add feature"} isPending={create.isPending || update.isPending} onCancel={onClose} />
      </form>
    </FormDialog>
  );
}
