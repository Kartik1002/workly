"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { DEFAULT_ROLES } from "@workly/shared";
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
import { useCreateProject } from "@/hooks/use-projects";
import { useSamplePeople } from "@/hooks/use-sample-people";
import { PROJECT_STATUS_OPTIONS } from "@/lib/task-meta";
import { PROJECT_STATUSES } from "@/types/project";

const projectFormSchema = z
  .object({
    name: z.string().trim().min(3, "Enter at least 3 characters").max(80, "Use 80 characters or fewer"),
    key: z.string().trim().toUpperCase().regex(/^[A-Z]{2,5}$/, "Use 2 to 5 letters"),
    client: z.string().trim().min(2, "Enter the client's name"),
    description: z.string().trim().max(500, "Use 500 characters or fewer"),
    status: z.enum(PROJECT_STATUSES),
    managerId: z.string().min(1, "Choose a manager"),
    memberIds: z.array(z.string()),
    startDate: z.string().min(1, "Choose a start date"),
    endDate: z.string().min(1, "Choose an end date"),
  })
  // Dates are YYYY-MM-DD, so comparing them as text also compares them as dates.
  .refine((values) => values.endDate >= values.startDate, {
    path: ["endDate"],
    message: "The end date must be on or after the start date",
  });

type ProjectFormValues = z.infer<typeof projectFormSchema>;

function ProjectForm({ onDone }: { onDone: () => void }) {
  const createProject = useCreateProject();
  const { data: members = [] } = useSamplePeople();
  const managers = members.filter((member) => DEFAULT_ROLES[member.role].permissions.includes("project:update"));
  const { register, control, handleSubmit, formState } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: {
      name: "",
      key: "",
      client: "",
      description: "",
      status: "PLANNING",
      managerId: "",
      memberIds: [],
      startDate: "",
      endDate: "",
    },
  });
  const { errors } = formState;
  const onSubmit = handleSubmit((values) => createProject.mutate(values, { onSuccess: onDone }));

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <FormField label="Name" error={errors.name?.message}>
          {(field) => <Input {...field} {...register("name")} autoFocus />}
        </FormField>
        <FormField label="Key" error={errors.key?.message} hint="Prefix for task IDs">
          {(field) => <Input {...field} {...register("key")} maxLength={5} className="font-mono uppercase" />}
        </FormField>
      </div>
      <FormField label="Client" error={errors.client?.message}>
        {(field) => <Input {...field} {...register("client")} />}
      </FormField>
      <FormField label="Description" error={errors.description?.message}>
        {(field) => <Textarea {...field} {...register("description")} rows={2} />}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Start date" error={errors.startDate?.message}>
          {(field) => <Input {...field} type="date" {...register("startDate")} />}
        </FormField>
        <FormField label="End date" error={errors.endDate?.message}>
          {(field) => <Input {...field} type="date" {...register("endDate")} />}
        </FormField>
        <FormField label="Project manager" error={errors.managerId?.message}>
          {({ id }) => (
            <Controller
              control={control}
              name="managerId"
              render={({ field }) => (
                <SelectField
                  id={id}
                  label="Project manager"
                  className="w-full"
                  value={field.value}
                  options={[{ value: "", label: "Choose a manager" }, ...managers.map((manager) => ({ value: manager.id, label: manager.name }))]}
                  onChange={field.onChange}
                />
              )}
            />
          )}
        </FormField>
        <FormField label="Status">
          {({ id }) => (
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <SelectField id={id} label="Status" className="w-full" value={field.value} options={PROJECT_STATUS_OPTIONS} onChange={field.onChange} />
              )}
            />
          )}
        </FormField>
      </div>
      <FormField label="Team members">
        {({ id }) => (
          <Controller
            control={control}
            name="memberIds"
            render={({ field }) => <PeoplePicker id={id} label="Team members" selectedIds={field.value} onChange={field.onChange} />}
          />
        )}
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
        <Button type="submit" disabled={createProject.isPending}>{createProject.isPending ? "Creating…" : "Create project"}</Button>
      </DialogFooter>
    </form>
  );
}

export function CreateProjectButton() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setIsOpen(true)}>
        <Plus aria-hidden />
        New project
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>New project</DialogTitle>
            <DialogDescription>Set the client, dates and team. You can add tasks afterwards.</DialogDescription>
          </DialogHeader>
          <ProjectForm onDone={() => setIsOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
