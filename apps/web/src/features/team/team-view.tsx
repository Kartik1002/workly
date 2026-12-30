"use client";

import { ROLE_NAMES } from "@workly/shared";
import { Ellipsis, Mail, Pencil, UserPlus, Users } from "lucide-react";
import { useState } from "react";

import { FilterSelect, SearchInput } from "@/components/shared/fields";
import { PageHeader, Panel } from "@/components/shared/page";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { UserLine } from "@/components/shared/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useTeamMembers } from "@/hooks/use-team";
import { DEPARTMENT_OPTIONS } from "@/lib/departments";
import { ROLE_OPTIONS } from "@/lib/task-meta";
import { usePermission } from "@/providers/session-provider";
import type { TeamMember, UserRole } from "@/types/user";

import { MemberDialog } from "./member-dialog";

function MemberActions({ member, onEdit }: { member: TeamMember; onEdit?: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${member.name}`} />}>
        <Ellipsis aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        {onEdit && (
          <DropdownMenuItem onClick={onEdit}>
            <Pencil aria-hidden />
            Edit
          </DropdownMenuItem>
        )}
        <DropdownMenuItem render={<a href={`mailto:${member.email}`} />}>
          <Mail aria-hidden />
          Send email
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function TeamView() {
  const canManage = usePermission("user:manage");
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState<string>();
  const [role, setRole] = useState<UserRole>();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editedMember, setEditedMember] = useState<TeamMember>();
  const { data: members, error, isPending, refetch } = useTeamMembers({ search: useDebouncedValue(search), department, role });

  const openDialog = (member?: TeamMember) => {
    setEditedMember(member);
    setIsDialogOpen(true);
  };

  return (
    <>
      <PageHeader
        title="Team Members"
        description="People, skills and the projects they work on."
        actions={
          canManage && (
            <Button onClick={() => openDialog()}>
              <UserPlus aria-hidden />
              Add member
            </Button>
          )
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput label="Search name, email or skill" value={search} onChange={setSearch} />
        <FilterSelect label="Department" allLabel="All departments" value={department} options={DEPARTMENT_OPTIONS} onChange={setDepartment} />
        <FilterSelect label="Role" allLabel="All roles" value={role} options={ROLE_OPTIONS} onChange={setRole} />
      </div>
      <Panel>
        {error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : isPending ? (
          <LoadingRows rows={8} />
        ) : members.length === 0 ? (
          <EmptyState icon={Users} title="No one found" description="Change the search or filters." />
        ) : (
          <Table className="min-w-5xl">
            <TableHeader>
              <TableRow className="hover:bg-transparent [&>th]:h-9 [&>th]:text-xs [&>th]:text-muted-foreground [&>th:first-child]:pl-4">
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Skills</TableHead>
                <TableHead>Projects</TableHead>
                <TableHead><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((member) => (
                <TableRow key={member.id} className="[&>td:first-child]:pl-4">
                  <TableCell><UserLine user={member} /></TableCell>
                  <TableCell className="text-muted-foreground">{member.email}</TableCell>
                  <TableCell>{member.department}</TableCell>
                  <TableCell>{ROLE_NAMES[member.role]}</TableCell>
                  <TableCell>
                    <div className="flex max-w-60 flex-wrap gap-1">
                      {member.skills.map((skill) => <Badge key={skill} variant="secondary" className="font-normal">{skill}</Badge>)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span title={member.projects.map((project) => project.name).join(", ")} className="font-mono text-xs text-muted-foreground">
                      {member.projects.map((project) => project.key).join(", ") || "None"}
                    </span>
                    <p className="text-xs text-muted-foreground tabular-nums">{member.openTaskCount} open {member.openTaskCount === 1 ? "task" : "tasks"}</p>
                  </TableCell>
                  <TableCell className="text-right">
                    <MemberActions member={member} onEdit={canManage ? () => openDialog(member) : undefined} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
      <MemberDialog open={isDialogOpen} onOpenChange={setIsDialogOpen} member={editedMember} />
    </>
  );
}
