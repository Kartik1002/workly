// Changes a project's delivery or forecast date. The API asks for a reason and keeps the history.

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { Project } from "@workly/shared";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { FormField } from "@/components/shared/fields";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useUpdateProject } from "@/hooks/use-projects";
import { pickChanged, showFieldErrors } from "@/lib/form-errors";

import { FormButtons, FormDialog } from "./form-dialog";

const datesFormSchema = z.object({
  endDate: z.iso.date("Enter a date"),
  forecastDate: z.string(),
  reason: z.string().trim().min(3, "Say why the date changes").max(500, "Use 500 characters or fewer"),
});

/** Revises the agreed or the forecast delivery date. */
export function DatesDialog({ project, onClose }: { project: Project; onClose: () => void }) {
  const update = useUpdateProject(project.id, "Dates revised");
  const { register, handleSubmit, setError, formState } = useForm<z.infer<typeof datesFormSchema>>({
    resolver: zodResolver(datesFormSchema),
    defaultValues: { endDate: project.endDate, forecastDate: project.forecastDate ?? "", reason: "" },
  });
  const { errors, dirtyFields } = formState;

  const onSubmit = handleSubmit(({ endDate, forecastDate, reason }) => {
    const changes = pickChanged({ endDate, forecastDate: forecastDate || null }, dirtyFields);
    update.mutate(
      { ...changes, reason },
      { onSuccess: onClose, onError: (error) => showFieldErrors(error, Object.keys(datesFormSchema.shape), setError) },
    );
  });

  return (
    <FormDialog title="Revise delivery dates" description="The original date stays on record, and everyone in the project can see the change." onClose={onClose}>
      <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Delivery date" error={errors.endDate?.message} hint="Agreed with the client">
            {(field) => <Input {...field} type="date" {...register("endDate")} />}
          </FormField>
          <FormField label="Forecast delivery" error={errors.forecastDate?.message} hint="Empty means on schedule">
            {(field) => <Input {...field} type="date" {...register("forecastDate")} />}
          </FormField>
        </div>
        <FormField label="Reason" error={errors.reason?.message}>
          {(field) => <Textarea {...field} {...register("reason")} rows={2} />}
        </FormField>
        <FormButtons label="Save dates" isPending={update.isPending} isDisabled={!dirtyFields.endDate && !dirtyFields.forecastDate} onCancel={onClose} />
      </form>
    </FormDialog>
  );
}
