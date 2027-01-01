// People in a project: role, allocation and workload.

"use client";

import type { ProjectMember } from "@workly/shared";
import { Pencil, UserMinus, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Panel } from "@/components/shared/page";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { UserLine } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AccountStatus, SkillList } from "@/features/team/employee-badges";
import { useProjectMembers, useRemoveProjectMember } from "@/hooks/use-projects";
import { PROJECT_ROLE_LABELS } from "@/lib/task-meta";
import { useCurrentUser, usePermission } from "@/providers/session-provider";

import { AddMemberDialog, EditMemberDialog } from "./team-dialogs";

function percent(value: number | null): string {
  return value === null ? "Not set" : `${value}%`;
}

function Responsibilities({ responsibilities, isManager }: ProjectMember) {
  const { milestones, features, openTasks, totalTasks } = responsibilities;
  const lines = [
    isManager && "Accountable for the project",
    milestones.length > 0 && `Milestones: ${milestones.map((item) => item.name).join(", ")}`,
    features.length > 0 && `Features: ${features.map((item) => item.name).join(", ")}`,
    totalTasks > 0 && `${openTasks} open of ${totalTasks} tasks`,
  ].filter((line) => line !== false);
  if (lines.length === 0) return <span className="text-muted-foreground">None yet</span>;
  return <ul className="space-y-0.5 text-xs">{lines.map((line) => <li key={line}>{line}</li>)}</ul>;
}

function RemoveDialog({ projectId, member, onClose }: { projectId: string; member: ProjectMember; onClose: () => void }) {
  const remove = useRemoveProjectMember(projectId);
  const { openTasks, milestones } = member.responsibilities;
  const consequences = [
    openTasks > 0 && ` They are taken off ${openTasks} open ${openTasks === 1 ? "task" : "tasks"}.`,
    milestones.length > 0 && ` ${milestones.length} ${milestones.length === 1 ? "milestone loses its owner" : "milestones lose their owner"}.`,
  ].filter(Boolean).join("");
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Remove ${member.user.name} from the project?`}
      description={`They can no longer open it, unless their role reaches every project. Their finished work keeps their name.${consequences}`}
      confirmLabel="Remove"
      isPending={remove.isPending}
      onConfirm={() => remove.mutate(member.user.id, { onSuccess: onClose })}
    />
  );
}

export function ProjectTeam({ projectId, isArchived }: { projectId: string; isArchived: boolean }) {
  const canManage = usePermission("project:manage_members") && !isArchived;
  const canOpenProfiles = usePermission("user:read");
  const canDelete = !useCurrentUser().organization.isDemo;
  const { data: members, error, refetch } = useProjectMembers(projectId);
  const [isAdding, setIsAdding] = useState(false);
  const [edited, setEdited] = useState<ProjectMember>();
  const [removed, setRemoved] = useState<ProjectMember>();

  if (!members) return <Panel>{error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows />}</Panel>;

  return (
    <Panel
      title="Team"
      description={canOpenProfiles ? "Total workload covers the projects you can see" : undefined}
      action={canManage && <Button size="sm" onClick={() => setIsAdding(true)}><UserPlus aria-hidden />Add member</Button>}
    >
      {members.length === 0 ? (
        <EmptyState icon={Users} title="No team members" />
      ) : (
        <Table className={canOpenProfiles ? "min-w-5xl" : undefined}>
          <TableHeader>
            <TableRow className="hover:bg-transparent [&>th]:h-9 [&>th]:text-xs [&>th]:text-muted-foreground [&>th:first-child]:pl-4">
              <TableHead>Person</TableHead>
              <TableHead>Project role</TableHead>
              <TableHead>Responsibilities</TableHead>
              {canOpenProfiles && <><TableHead>Skills</TableHead><TableHead>Allocation</TableHead><TableHead>Total workload</TableHead></>}
              {canManage && <TableHead><span className="sr-only">Actions</span></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member) => {
              const { user, staffing } = member;
              return (
                <TableRow key={user.id} className="align-top [&>td:first-child]:pl-4">
                  <TableCell>
                    {canOpenProfiles ? (
                      <Link href={`/team/${user.id}`} className="block rounded hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"><UserLine user={user} /></Link>
                    ) : (
                      <UserLine user={user} />
                    )}
                    {!member.isActive && <div className="mt-1"><AccountStatus isActive={false} /></div>}
                  </TableCell>
                  <TableCell>{member.isManager ? "Project manager" : PROJECT_ROLE_LABELS[member.role]}</TableCell>
                  <TableCell className="max-w-72 whitespace-normal"><Responsibilities {...member} /></TableCell>
                  {canOpenProfiles && staffing && (
                    <>
                      <TableCell><SkillList skills={staffing.skills} className="max-w-52" /></TableCell>
                      <TableCell className="tabular-nums">{percent(staffing.allocationPercent)}</TableCell>
                      <TableCell className="text-xs tabular-nums">
                        <p>{staffing.workload.openTasks} open, {staffing.workload.overdueTasks} overdue</p>
                        <p className={(staffing.workload.allocationPercent ?? 0) > 100 ? "font-medium text-danger" : "text-muted-foreground"}>
                          Allocation {percent(staffing.workload.allocationPercent).toLowerCase()}
                        </p>
                      </TableCell>
                    </>
                  )}
                  {canManage && (
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${user.name}`} onClick={() => setEdited(member)}><Pencil aria-hidden /></Button>
                      {canDelete && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Remove ${user.name}`}
                          title={member.isManager ? "Choose another project manager first" : undefined}
                          disabled={member.isManager}
                          onClick={() => setRemoved(member)}
                        >
                          <UserMinus aria-hidden />
                        </Button>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      {isAdding && <AddMemberDialog projectId={projectId} memberIds={members.map((member) => member.user.id)} onClose={() => setIsAdding(false)} />}
      {edited && <EditMemberDialog projectId={projectId} member={edited} onClose={() => setEdited(undefined)} />}
      {removed && <RemoveDialog projectId={projectId} member={removed} onClose={() => setRemoved(undefined)} />}
    </Panel>
  );
}
