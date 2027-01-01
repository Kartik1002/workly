// Forms for adding a person to a project and changing their role or allocation.

"use client";

import type { ProjectMember, User } from "@workly/shared";
import { type FormEvent, useState } from "react";

import { FormField, SearchInput, SelectField } from "@/components/shared/fields";
import { MultiSelect } from "@/components/shared/multi-select";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { UserLine } from "@/components/shared/user-avatar";
import { Input } from "@/components/ui/input";
import { SkillList } from "@/features/team/employee-badges";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useEmployees, useEmployeeWork, useSkills } from "@/hooks/use-employees";
import { useAddProjectMember, useUpdateProjectMember } from "@/hooks/use-projects";
import { PROJECT_ROLE_OPTIONS, toOptions } from "@/lib/task-meta";
import { cn } from "@/lib/utils";

import { FormButtons, FormDialog } from "./form-dialog";

type Role = ProjectMember["role"];

const RESULTS = 8;

/** Undefined when the text is not a whole number from 1 to 100. */
function parseAllocation(text: string): number | null | undefined {
  if (text.trim() === "") return null;
  const value = Number(text);
  return Number.isInteger(value) && value >= 1 && value <= 100 ? value : undefined;
}

interface RoleFieldsProps {
  role: Role;
  onRoleChange: (role: Role) => void;
  allocation: string;
  onAllocationChange: (allocation: string) => void;
}

function RoleFields({ role, onRoleChange, allocation, onAllocationChange }: RoleFieldsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField label="Project role" hint="A label. It gives no permissions.">
        {({ id }) => <SelectField id={id} label="Project role" className="w-full" value={role} options={PROJECT_ROLE_OPTIONS} onChange={onRoleChange} />}
      </FormField>
      <FormField
        label="Allocation (%)"
        hint="Share of working time. Can be empty."
        error={parseAllocation(allocation) === undefined ? "Use a whole number from 1 to 100" : undefined}
      >
        {(field) => <Input {...field} inputMode="numeric" value={allocation} onChange={(event) => onAllocationChange(event.target.value)} />}
      </FormField>
    </div>
  );
}

function CurrentWorkload({ user }: { user: User }) {
  const { data, error } = useEmployeeWork(user.id);
  if (error) return <p role="alert" className="text-sm text-muted-foreground">The workload could not be loaded.</p>;
  if (!data) return <p className="text-sm text-muted-foreground">Loading the workload…</p>;
  const { openTasks, overdueTasks, allocationPercent } = data.workload;
  return (
    <p className="rounded-lg bg-muted px-3 py-2 text-sm">
      <span className="font-medium">{user.name}</span> has {openTasks} open {openTasks === 1 ? "task" : "tasks"}, {overdueTasks} overdue,
      and {allocationPercent === null ? "no planned allocation" : `is ${allocationPercent}% allocated`} in the projects you can see.
    </p>
  );
}

export function AddMemberDialog({ projectId, memberIds, onClose }: { projectId: string; memberIds: string[]; onClose: () => void }) {
  const add = useAddProjectMember(projectId);
  const { data: skills = [] } = useSkills();
  const [search, setSearch] = useState("");
  const [skillIds, setSkillIds] = useState<string[]>([]);
  const [chosen, setChosen] = useState<User>();
  const [role, setRole] = useState<Role>("DEVELOPER");
  const [allocation, setAllocation] = useState("");
  const { data, error, refetch } = useEmployees({ search: useDebouncedValue(search.trim()), skillIds, status: "ACTIVE", pageSize: RESULTS });
  const allocationPercent = parseAllocation(allocation);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!chosen || allocationPercent === undefined) return;
    add.mutate({ userId: chosen.id, role, allocationPercent }, { onSuccess: onClose });
  };

  return (
    <FormDialog title="Add team member" description="Find someone by name or skill, and check their workload first." onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <SearchInput label="Search name or email" value={search} onChange={setSearch} />
          <MultiSelect label="Skills" placeholder="Any skill" selected={skillIds} options={toOptions(skills)} onChange={setSkillIds} />
        </div>
        <fieldset className="max-h-64 overflow-y-auto rounded-lg border">
          <legend className="sr-only">Employee</legend>
          {!data ? (
            error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows rows={3} />
          ) : data.items.length === 0 ? (
            <p className="p-4 text-center text-sm text-muted-foreground">No one matches.</p>
          ) : (
            data.items.map((user) => {
              const isMember = memberIds.includes(user.id);
              return (
                <label
                  key={user.id}
                  className={cn(
                    "flex items-center gap-3 border-b px-3 py-2 text-sm last:border-b-0 has-checked:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-inset",
                    isMember ? "opacity-60" : "cursor-pointer hover:bg-muted",
                  )}
                >
                  <input type="radio" name="employee" aria-label={user.name} disabled={isMember} checked={chosen?.id === user.id} onChange={() => setChosen(user)} className="accent-primary" />
                  <span className="min-w-0 flex-1"><UserLine user={user} detail={isMember ? "Already in the team" : undefined} /></span>
                  <SkillList skills={user.skills} className="max-w-52 justify-end max-sm:hidden" />
                </label>
              );
            })
          )}
          {data && data.total > RESULTS && <p className="px-3 py-2 text-xs text-muted-foreground">Showing {RESULTS} of {data.total}. Search to find others.</p>}
        </fieldset>
        {chosen && <CurrentWorkload user={chosen} />}
        <RoleFields role={role} onRoleChange={setRole} allocation={allocation} onAllocationChange={setAllocation} />
        <FormButtons label="Add to team" isPending={add.isPending} isDisabled={!chosen || allocationPercent === undefined} onCancel={onClose} />
      </form>
    </FormDialog>
  );
}

export function EditMemberDialog({ projectId, member, onClose }: { projectId: string; member: ProjectMember; onClose: () => void }) {
  const update = useUpdateProjectMember(projectId, member.user.id);
  const [role, setRole] = useState<Role>(member.role);
  const [allocation, setAllocation] = useState(String(member.staffing?.allocationPercent ?? ""));
  const allocationPercent = parseAllocation(allocation);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (allocationPercent !== undefined) update.mutate({ role, allocationPercent }, { onSuccess: onClose });
  };

  return (
    <FormDialog title="Edit team member" description={`Role and planned time of ${member.user.name} in this project.`} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <RoleFields role={role} onRoleChange={setRole} allocation={allocation} onAllocationChange={setAllocation} />
        <FormButtons label="Save changes" isPending={update.isPending} isDisabled={allocationPercent === undefined} onCancel={onClose} />
      </form>
    </FormDialog>
  );
}
