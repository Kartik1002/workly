"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ROLE_KEYS } from "@workly/shared";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { FormField, SelectField } from "@/components/shared/fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useSaveTeamMember } from "@/hooks/use-team";
import { DEPARTMENT_OPTIONS } from "@/lib/departments";
import { parseSkills } from "@/lib/skills";
import { ROLE_OPTIONS } from "@/lib/task-meta";
import type { TeamMember } from "@/types/user";

const memberFormSchema = z.object({
  name: z.string().trim().min(2, "Enter a full name"),
  email: z.email("Enter a valid email address"),
  jobTitle: z.string().trim().min(2, "Enter a job title"),
  department: z.string().min(1),
  role: z.enum(ROLE_KEYS),
  skills: z.string(),
});

type MemberFormValues = z.infer<typeof memberFormSchema>;

function MemberForm({ member, onDone }: { member?: TeamMember; onDone: () => void }) {
  const saveMember = useSaveTeamMember(member?.id);
  const { register, control, handleSubmit, formState } = useForm<MemberFormValues>({
    resolver: zodResolver(memberFormSchema),
    defaultValues: {
      name: member?.name ?? "",
      email: member?.email ?? "",
      jobTitle: member?.jobTitle ?? "",
      department: member?.department ?? "Engineering",
      role: member?.role ?? "DEVELOPER",
      skills: member?.skills.join(", ") ?? "",
    },
  });
  const { errors } = formState;
  const onSubmit = handleSubmit((values) => {
    saveMember.mutate({ ...values, skills: parseSkills(values.skills) }, { onSuccess: onDone });
  });

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4">
      <FormField label="Name" error={errors.name?.message}>
        {(field) => <Input {...field} {...register("name")} autoFocus />}
      </FormField>
      <FormField label="Email" error={errors.email?.message}>
        {(field) => <Input {...field} type="email" {...register("email")} />}
      </FormField>
      <FormField label="Job title" error={errors.jobTitle?.message}>
        {(field) => <Input {...field} {...register("jobTitle")} />}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Department">
          {({ id }) => (
            <Controller
              control={control}
              name="department"
              render={({ field }) => (
                <SelectField id={id} label="Department" className="w-full" value={field.value} options={DEPARTMENT_OPTIONS} onChange={field.onChange} />
              )}
            />
          )}
        </FormField>
        <FormField label="Role">
          {({ id }) => (
            <Controller
              control={control}
              name="role"
              render={({ field }) => (
                <SelectField id={id} label="Role" className="w-full" value={field.value} options={ROLE_OPTIONS} onChange={field.onChange} />
              )}
            />
          )}
        </FormField>
      </div>
      <FormField label="Skills" hint="Separate skills with commas">
        {(field) => <Input {...field} {...register("skills")} />}
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
        <Button type="submit" disabled={saveMember.isPending}>{member ? "Save changes" : "Add member"}</Button>
      </DialogFooter>
    </form>
  );
}

interface MemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Leave out to add a new member. */
  member?: TeamMember;
}

export function MemberDialog({ open, onOpenChange, member }: MemberDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{member ? "Edit team member" : "Add team member"}</DialogTitle>
          <DialogDescription>
            {member ? `Update details for ${member.name}.` : "Prototype: no invitation email is sent."}
          </DialogDescription>
        </DialogHeader>
        <MemberForm member={member} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
