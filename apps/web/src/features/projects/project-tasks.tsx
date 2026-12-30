"use client";

import type { TaskStatusKey } from "@workly/shared";
import { ListTodo } from "lucide-react";
import { useState } from "react";

import { PriorityLabel, TaskStatusBadge } from "@/components/shared/badges";
import { DueDate } from "@/components/shared/due-date";
import { FilterSelect, SearchInput } from "@/components/shared/fields";
import { Panel } from "@/components/shared/page";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useProjectTasks } from "@/hooks/use-projects";
import { ALL_TASK_STATUS_OPTIONS } from "@/lib/task-meta";

const PAGE_SIZE = 10;

/** Read-only until tasks have their own API. */
export function ProjectTasks({ projectId }: { projectId: string }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<TaskStatusKey>();
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useProjectTasks(projectId, { search: useDebouncedValue(search.trim()), status, page, pageSize: PAGE_SIZE });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput label="Search title or key" value={search} onChange={(value) => { setSearch(value); setPage(1); }} />
        <FilterSelect label="Task status" allLabel="All statuses" value={status} options={ALL_TASK_STATUS_OPTIONS} onChange={(value) => { setStatus(value); setPage(1); }} />
      </div>
      <Panel>
        {!data ? (
          error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows />
        ) : data.total === 0 ? (
          <EmptyState icon={ListTodo} title="No tasks found" description={search || status ? "Change the search or the filter." : undefined} />
        ) : (
          <>
            <Table className="min-w-4xl">
              <TableHeader>
                <TableRow className="hover:bg-transparent [&>th]:h-9 [&>th]:text-xs [&>th]:text-muted-foreground [&>th:first-child]:pl-4">
                  <TableHead>Task</TableHead>
                  <TableHead>Feature</TableHead>
                  <TableHead>Assignee</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Due date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((task) => (
                  <TableRow key={task.id} className="[&>td:first-child]:pl-4">
                    <TableCell className="max-w-80">
                      <span className="flex items-baseline gap-2.5">
                        <span className="w-14 shrink-0 font-mono text-xs text-muted-foreground">{task.key}</span>
                        <span className="truncate font-medium" title={task.title}>{task.title}</span>
                      </span>
                    </TableCell>
                    <TableCell className="max-w-44 truncate text-muted-foreground">{task.feature?.name ?? "None"}</TableCell>
                    <TableCell>{task.assignee?.name ?? <span className="text-muted-foreground">Unassigned</span>}</TableCell>
                    <TableCell><PriorityLabel priority={task.priority} /></TableCell>
                    <TableCell><TaskStatusBadge status={task.status} /></TableCell>
                    <TableCell><DueDate date={task.dueDate} isCompleted={task.status === "COMPLETED" || task.status === "CANCELLED"} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />
          </>
        )}
      </Panel>
    </div>
  );
}
