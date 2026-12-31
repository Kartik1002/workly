// Who works on which project, how much, and on what.

"use client";

import type { Allocation } from "@workly/shared";
import { BriefcaseBusiness } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ProjectStatusBadge } from "@/components/shared/badges";
import { Panel } from "@/components/shared/page";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { UserLine } from "@/components/shared/user-avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAllocations } from "@/hooks/use-employees";
import { PROJECT_ROLE_LABELS } from "@/lib/task-meta";

const PAGE_SIZE = 10;

function AssignedTasks({ allocation: { taskCount, openTaskCount, openTasks } }: { allocation: Allocation }) {
  if (taskCount === 0) return <span className="text-muted-foreground">None</span>;
  const more = openTaskCount - openTasks.length;
  return (
    <div className="max-w-72 space-y-0.5">
      <p className="tabular-nums">{openTaskCount} open of {taskCount}</p>
      <ul className="text-xs text-muted-foreground">
        {openTasks.map((task) => (
          <li key={task.id} className="truncate" title={task.title}><Link href={`/tasks/${task.id}`} className="hover:text-primary hover:underline"><span className="font-mono">{task.key}</span> {task.title}</Link></li>
        ))}
        {more > 0 && <li>and {more} more</li>}
      </ul>
    </div>
  );
}

interface AllocationTableProps {
  search?: string;
  /** Shows one person's projects and hides the employee column. */
  userId?: string;
  title?: string;
}

export function AllocationTable({ search, userId, title }: AllocationTableProps) {
  const [page, setPage] = useState(1);
  const { data, error, isPending, refetch } = useAllocations({ search, userId, page, pageSize: PAGE_SIZE });

  return (
    <Panel title={title}>
      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <LoadingRows />
      ) : data.total === 0 ? (
        <EmptyState icon={BriefcaseBusiness} title="No project allocations" description={search ? "Change the search." : undefined} />
      ) : (
        <>
          <Table className="min-w-4xl">
            <TableHeader>
              <TableRow className="hover:bg-transparent [&>th]:h-9 [&>th]:text-xs [&>th]:text-muted-foreground [&>th:first-child]:pl-4">
                {!userId && <TableHead>Employee</TableHead>}
                <TableHead>Project</TableHead>
                <TableHead>Project role</TableHead>
                <TableHead>Assigned features</TableHead>
                <TableHead>Assigned tasks</TableHead>
                <TableHead className="pr-4 text-right">Allocation</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((allocation) => {
                const { user, project, projectRole, isManager, features, allocationPercent } = allocation;
                return (
                  <TableRow key={`${user.id}-${project.id}`} className="align-top [&>td:first-child]:pl-4">
                    {!userId && (
                      <TableCell>
                        <Link href={`/team/${user.id}`} className="block rounded hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                          <UserLine user={user} />
                        </Link>
                      </TableCell>
                    )}
                    <TableCell>
                      <p className="mb-1 font-medium"><Link href={`/projects/${project.id}`} className="hover:text-primary">{project.name}</Link></p>
                      <ProjectStatusBadge status={project.status} />
                    </TableCell>
                    <TableCell>{isManager ? "Project manager" : PROJECT_ROLE_LABELS[projectRole]}</TableCell>
                    <TableCell className="max-w-52 whitespace-normal">
                      {features.map((feature) => feature.name).join(", ") || <span className="text-muted-foreground">None</span>}
                    </TableCell>
                    <TableCell><AssignedTasks allocation={allocation} /></TableCell>
                    <TableCell className="pr-4 text-right tabular-nums">
                      {allocationPercent === null ? <span className="text-muted-foreground">Not set</span> : `${allocationPercent}%`}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {data.total > PAGE_SIZE && <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />}
        </>
      )}
    </Panel>
  );
}
