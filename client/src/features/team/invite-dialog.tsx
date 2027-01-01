// Form for inviting someone. The link is shown once, because the API stores only its hash.

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { type CreatedInvitation, createInvitationInputSchema, type NamedItem, type Role } from "@workly/shared";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { FormField, SelectField } from "@/components/shared/fields";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useCreateInvitation, useDepartments, useRoles } from "@/hooks/use-employees";
import { formatTimestampDate } from "@/lib/dates";
import { showFieldErrors } from "@/lib/form-errors";
import { useCurrentUser } from "@/providers/session-provider";

import { DepartmentField, getRoleOptions } from "./employee-dialog";

/** The API's own rules, with every control present. An empty department means none. */
const formSchema = z.object({
  ...createInvitationInputSchema.shape,
  departmentId: z.string(),
  roleId: z.string().min(1, "Choose a role"),
});
type FormValues = z.infer<typeof formSchema>;

interface InviteFormProps {
  roles: Role[];
  departments: NamedItem[];
  onCancel: () => void;
  onCreated: (created: CreatedInvitation) => void;
}

function InviteForm({ roles, departments, onCancel, onCreated }: InviteFormProps) {
  const { permissions } = useCurrentUser();
  const create = useCreateInvitation();
  const { register, control, handleSubmit, setError, formState } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", email: "", jobTitle: "", departmentId: "", roleId: "" },
  });
  const { errors } = formState;

  const onSubmit = handleSubmit(({ departmentId, ...values }) => {
    create.mutate(
      { ...values, departmentId: departmentId || null },
      { onSuccess: onCreated, onError: (error) => showFieldErrors(error, Object.keys(formSchema.shape), setError) },
    );
  });

  return (
    <form method="post" onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4">
      <FormField label="Full name" error={errors.name?.message}>
        {(field) => <Input {...field} {...register("name")} autoFocus autoComplete="off" />}
      </FormField>
      <FormField label="Email" error={errors.email?.message} hint="With Google or GitHub, they need an account with this email">
        {(field) => <Input {...field} type="email" {...register("email")} autoComplete="off" />}
      </FormField>
      <FormField label="Job title" error={errors.jobTitle?.message}>
        {(field) => <Input {...field} {...register("jobTitle")} autoComplete="off" />}
      </FormField>
      <FormField label="Department" error={errors.departmentId?.message}>
        {({ id }) => (
          <Controller
            control={control}
            name="departmentId"
            render={({ field }) => <DepartmentField id={id} value={field.value} departments={departments} onChange={field.onChange} />}
          />
        )}
      </FormField>
      <FormField label="System role" error={errors.roleId?.message}>
        {({ id }) => (
          <Controller
            control={control}
            name="roleId"
            render={({ field }) => (
              <SelectField
                id={id}
                label="System role"
                className="w-full"
                value={field.value}
                options={[{ value: "", label: "Choose a role" }, ...getRoleOptions(roles, permissions)]}
                onChange={field.onChange}
              />
            )}
          />
        )}
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={create.isPending}>Create invitation</Button>
      </DialogFooter>
    </form>
  );
}

function InvitationLink({ created: { invitation, link }, onDone }: { created: CreatedInvitation; onDone: () => void }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied");
    } catch {
      toast.error("The link could not be copied. Select it and copy it yourself.");
    }
  };
  return (
    <div className="space-y-4">
      <FormField label={`Link for ${invitation.name}`} hint={`Works once, until ${formatTimestampDate(invitation.expiresAt)}. It is not shown again.`}>
        {(field) => (
          <div className="flex gap-2">
            <Input {...field} readOnly value={link} onFocus={(event) => event.target.select()} className="font-mono" />
            <Button type="button" onClick={() => void copy()}>Copy</Button>
          </div>
        )}
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>Done</Button>
      </DialogFooter>
    </div>
  );
}

export function InviteDialog({ onClose }: { onClose: () => void }) {
  const roles = useRoles();
  const departments = useDepartments();
  const [created, setCreated] = useState<CreatedInvitation>();
  const error = roles.error ?? departments.error;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{created ? "Invitation created" : "Invite someone"}</DialogTitle>
          <DialogDescription>
            {created
              ? created.emailSent
                ? `An email with this link is on its way to ${created.invitation.email}. You can also send it yourself, but to nobody else.`
                : `No email was sent. Send this link to ${created.invitation.email} yourself, and to nobody else.`
              : "They join with Google, GitHub or a password of their own, in the role you choose here."}
          </DialogDescription>
        </DialogHeader>
        {created ? (
          <InvitationLink created={created} onDone={onClose} />
        ) : roles.data && departments.data ? (
          <InviteForm roles={roles.data} departments={departments.data} onCancel={onClose} onCreated={setCreated} />
        ) : error ? (
          <ErrorState error={error} onRetry={() => void Promise.all([roles.refetch(), departments.refetch()])} />
        ) : (
          <LoadingRows rows={5} />
        )}
      </DialogContent>
    </Dialog>
  );
}
