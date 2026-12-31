// Form for adding and editing an employee.

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  createUserInputSchema,
  type NamedItem,
  newPasswordSchema,
  PASSWORD_MIN_LENGTH,
  type Permission,
  type Role,
  type UpdateUserInput,
  type User,
  type UserDetails,
} from "@workly/shared";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { FormField, SelectField } from "@/components/shared/fields";
import { MultiSelect } from "@/components/shared/multi-select";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  useCreateDepartment,
  useCreateEmployee,
  useDepartments,
  useRoles,
  useSkills,
  useUpdateEmployee,
} from "@/hooks/use-employees";
import { today } from "@/lib/dates";
import { showFieldErrors } from "@/lib/form-errors";
import { generatePassword } from "@/lib/passwords";
import { toOptions } from "@/lib/task-meta";
import { useCurrentUser } from "@/providers/session-provider";

/** The API's own rules, with every control present. An empty department means none. */
const editSchema = z.object({
  name: createUserInputSchema.shape.name,
  email: createUserInputSchema.shape.email,
  jobTitle: createUserInputSchema.shape.jobTitle,
  departmentId: z.string(),
  roleId: z.string().min(1, "Choose a role"),
  skillIds: z.array(z.string()).max(30, "Choose 30 skills or fewer"),
  joinedAt: z.iso.date("Enter a date"),
  password: z.string().refine((value) => value === "" || newPasswordSchema.safeParse(value).success, {
    error: `Use at least ${PASSWORD_MIN_LENGTH} characters`,
  }),
});
const createSchema = editSchema.extend({ password: newPasswordSchema });

type FormValues = z.infer<typeof editSchema>;

export function DepartmentField({ id, value, departments, onChange }: { id: string; value: string; departments: NamedItem[]; onChange: (id: string) => void }) {
  const createDepartment = useCreateDepartment();
  const [name, setName] = useState<string>();

  if (name === undefined) {
    return (
      <div className="flex gap-2">
        <SelectField id={id} label="Department" className="min-w-0 flex-1" value={value} options={[{ value: "", label: "None" }, ...toOptions(departments)]} onChange={onChange} />
        <Button type="button" variant="outline" aria-label="New department" onClick={() => setName("")}>New</Button>
      </div>
    );
  }

  const add = () => {
    createDepartment.mutate(name, {
      onSuccess: (department) => {
        onChange(department.id);
        setName(undefined);
      },
    });
  };
  return (
    <div className="flex gap-2">
      <Input
        id={id}
        autoFocus
        aria-label="New department name"
        placeholder="Name"
        maxLength={60}
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          // Enter would submit the whole form.
          event.preventDefault();
          if (name.trim() && !createDepartment.isPending) add();
        }}
      />
      <Button type="button" disabled={!name.trim() || createDepartment.isPending} onClick={add}>Add</Button>
      <Button type="button" variant="outline" onClick={() => setName(undefined)}>Cancel</Button>
    </div>
  );
}

/** The API refuses roles that can do more than the signed-in person, so they are not offered. */
export function getRoleOptions(roles: Role[], permissions: Permission[], currentId?: string) {
  return roles
    .filter((role) => role.id === currentId || role.permissions.every((permission) => permissions.includes(permission)))
    .map((role) => ({ value: role.id, label: role.name }));
}

interface EmployeeFormProps {
  employee?: User;
  roles: Role[];
  departments: NamedItem[];
  skills: NamedItem[];
  onDone: () => void;
  onCreated?: (employee: UserDetails) => void;
}

function EmployeeForm({ employee, roles, departments, skills, onDone, onCreated }: EmployeeFormProps) {
  const { permissions } = useCurrentUser();
  const create = useCreateEmployee();
  const update = useUpdateEmployee(employee?.id ?? "");
  const isPending = create.isPending || update.isPending;

  const roleOptions = getRoleOptions(roles, permissions, employee?.role.id);

  const { register, control, handleSubmit, setError, setValue, formState } = useForm<FormValues>({
    resolver: zodResolver(employee ? editSchema : createSchema),
    defaultValues: {
      name: employee?.name ?? "",
      email: employee?.email ?? "",
      jobTitle: employee?.jobTitle ?? "",
      departmentId: employee?.department?.id ?? "",
      roleId: employee?.role.id ?? "",
      skillIds: employee?.skills.map((skill) => skill.id) ?? [],
      joinedAt: employee?.joinedAt ?? today(),
      password: "",
    },
  });
  const { errors, dirtyFields } = formState;

  // The mutation also shows the refusal as a toast.
  const onError = (error: Error) => showFieldErrors(error, Object.keys(editSchema.shape), setError);

  const onSubmit = handleSubmit(({ departmentId, ...values }) => {
    const input = { ...values, departmentId: departmentId || null };
    if (!employee) {
      create.mutate(input, {
        onError,
        onSuccess: (created) => {
          onDone();
          onCreated?.(created);
        },
      });
      return;
    }
    // Only what was edited, so saving cannot undo a colleague's change to another field.
    const changes: UpdateUserInput = Object.fromEntries(
      Object.entries(input).filter(([field, value]) => dirtyFields[field as keyof FormValues] && !(field === "password" && value === "")),
    );
    if (Object.keys(changes).length === 0) onDone();
    else update.mutate(changes, { onError, onSuccess: onDone });
  });

  return (
    <form method="post" onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4">
      <FormField label="Full name" error={errors.name?.message}>
        {(field) => <Input {...field} {...register("name")} autoFocus autoComplete="off" />}
      </FormField>
      <FormField label="Email" error={errors.email?.message} hint="Used to sign in">
        {(field) => <Input {...field} type="email" {...register("email")} autoComplete="off" />}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Job title" error={errors.jobTitle?.message}>
          {(field) => <Input {...field} {...register("jobTitle")} autoComplete="off" />}
        </FormField>
        <FormField label="Joining date" error={errors.joinedAt?.message}>
          {(field) => <Input {...field} type="date" {...register("joinedAt")} />}
        </FormField>
      </div>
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
              <SelectField id={id} label="System role" className="w-full" value={field.value} options={[...(employee ? [] : [{ value: "", label: "Choose a role" }]), ...roleOptions]} onChange={field.onChange} />
            )}
          />
        )}
      </FormField>
      <FormField label="Skills" error={errors.skillIds?.message}>
        {({ id }) => (
          <Controller
            control={control}
            name="skillIds"
            render={({ field }) => (
              <MultiSelect id={id} label="Skills" placeholder="Choose skills" className="w-full max-w-none" selected={field.value} options={toOptions(skills)} onChange={field.onChange} />
            )}
          />
        )}
      </FormField>
      <FormField
        label={employee ? "New password" : "First password"}
        error={errors.password?.message}
        hint={employee ? "Leave empty to keep the current one. A new password signs them out and disconnects Google and GitHub." : "No email is sent. Give it to them yourself; they can change it in Settings."}
      >
        {(field) => (
          <div className="flex gap-2">
            <Input {...field} {...register("password")} autoComplete="off" spellCheck={false} className="font-mono" />
            <Button type="button" variant="outline" onClick={() => setValue("password", generatePassword(), { shouldDirty: true, shouldValidate: true })}>
              Generate
            </Button>
          </div>
        )}
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
        <Button type="submit" disabled={isPending}>{employee ? "Save changes" : "Add employee"}</Button>
      </DialogFooter>
    </form>
  );
}

/** Loads the choices first, so the form never opens with empty lists. */
function EmployeeFormLoader(props: Pick<EmployeeFormProps, "employee" | "onDone" | "onCreated">) {
  const roles = useRoles();
  const departments = useDepartments();
  const skills = useSkills();
  const failed = [roles, departments, skills].filter((query) => query.error && !query.data);

  if (failed[0]?.error) {
    return <ErrorState error={failed[0].error} onRetry={() => failed.forEach((query) => void query.refetch())} />;
  }
  if (!roles.data || !departments.data || !skills.data) return <LoadingRows rows={6} />;
  return <EmployeeForm {...props} roles={roles.data} departments={departments.data} skills={skills.data} />;
}

interface EmployeeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Leave out to add someone. */
  employee?: User;
  onCreated?: (employee: UserDetails) => void;
}

export function EmployeeDialog({ open, onOpenChange, employee, onCreated }: EmployeeDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{employee ? "Edit employee" : "Add employee"}</DialogTitle>
          <DialogDescription>
            {employee ? `Update details for ${employee.name}.` : "You can add a picture afterwards, on their profile."}
          </DialogDescription>
        </DialogHeader>
        <EmployeeFormLoader employee={employee} onDone={() => onOpenChange(false)} onCreated={onCreated} />
      </DialogContent>
    </Dialog>
  );
}
