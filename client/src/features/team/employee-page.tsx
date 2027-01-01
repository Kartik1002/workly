// Page of one employee, also used for the person's own profile.

"use client";

import { useParams } from "next/navigation";
import type { ReactNode } from "react";

import { PageHeader, Panel } from "@/components/shared/page";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useEmployee } from "@/hooks/use-employees";
import { formatDate, formatTimestampDate } from "@/lib/dates";
import { useCurrentUser, usePermission } from "@/providers/session-provider";

import { AllocationTable } from "./allocation-table";
import { AvatarControl } from "./avatar-control";
import { EmployeeButtons } from "./employee-actions";
import { AccountStatus, SkillList } from "./employee-badges";
import { EmployeeWork } from "./employee-work";

function EmployeeProfile({ userId, title, company }: { userId: string; title?: string; company?: string }) {
  const currentUser = useCurrentUser();
  const isOwn = userId === currentUser.id;
  const canChangePicture = usePermission("user:manage") || isOwn;
  const seesEveryProject = usePermission("project:read_all");
  const { data: employee, error, refetch } = useEmployee(userId);

  if (!employee) {
    return <Panel>{error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows rows={8} />}</Panel>;
  }

  const facts: [string, ReactNode][] = [
    ["Email", <a key="email" href={`mailto:${employee.email}`} className="hover:text-primary hover:underline">{employee.email}</a>],
    ["System role", employee.role.name],
    ["Department", employee.department?.name ?? "None"],
    ["Joined", formatDate(employee.joinedAt)],
    ...(company ? [["Company", company] satisfies [string, ReactNode]] : []),
    ...(employee.location ? [["Location", employee.location] satisfies [string, ReactNode]] : []),
    ...(employee.deactivatedAt ? [["Deactivated", formatTimestampDate(employee.deactivatedAt)] satisfies [string, ReactNode]] : []),
  ];

  return (
    <>
      <PageHeader title={title ?? employee.name} actions={<EmployeeButtons employee={employee} />} />
      <Panel>
        <div className="flex flex-wrap items-center gap-4 p-4">
          <UserAvatar user={employee} size="lg" className="size-16! text-lg" />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="flex flex-wrap items-center gap-2 font-semibold">{employee.name}<AccountStatus isActive={employee.isActive} /></p>
            <p className="text-sm text-muted-foreground">{employee.jobTitle}</p>
          </div>
          {canChangePicture && <AvatarControl employee={employee} />}
        </div>
        {employee.bio && <p className="px-4 pb-4 text-sm">{employee.bio}</p>}
        <dl className="grid gap-4 border-t p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 break-words">{value}</dd>
            </div>
          ))}
          <div className="sm:col-span-2">
            <dt className="mb-1 text-xs text-muted-foreground">Skills</dt>
            <dd><SkillList skills={employee.skills} /></dd>
          </div>
        </dl>
      </Panel>
      {!seesEveryProject && !isOwn && (
        <p className="text-sm text-muted-foreground">
          The work below covers only the projects you are in. {employee.name} may have other commitments.
        </p>
      )}
      <EmployeeWork userId={userId} />
      <AllocationTable userId={userId} title="Projects" />
    </>
  );
}

export function EmployeePage() {
  const { userId } = useParams<{ userId: string }>();
  return <EmployeeProfile userId={userId} />;
}

export function OwnProfile() {
  const { id, organization } = useCurrentUser();
  return <EmployeeProfile userId={id} title="Profile" company={organization.name} />;
}
