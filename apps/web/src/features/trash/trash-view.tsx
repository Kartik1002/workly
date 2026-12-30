"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";

import { PageHeader, Panel } from "@/components/shared/page";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDeletedTasks, useRestoreTask } from "@/hooks/use-tasks";
import { formatDateTime } from "@/lib/dates";

const PAGE_SIZE = 10;

export function TrashView() {
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useDeletedTasks(page, PAGE_SIZE);
  const restoreTask = useRestoreTask();
  // Restoring the last task of the last page leaves that page empty.
  if (data && data.total > 0 && data.items.length === 0 && page > 1) setPage(page - 1);

  return (
    <>
      <PageHeader title="Trash" description="Deleted tasks keep their subtasks and history, and can be restored." />
      <Panel>
        {!data ? (
          error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows rows={3} />
        ) : data.total === 0 ? (
          <EmptyState icon={Trash2} title="The trash is empty" description="Deleted tasks appear here." />
        ) : (
          <>
            <Table className="min-w-3xl">
              <TableHeader>
                <TableRow className="hover:bg-transparent [&>th]:h-9 [&>th]:text-xs [&>th]:text-muted-foreground [&>th:first-child]:pl-4">
                  <TableHead>Task</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead>Deleted by</TableHead>
                  <TableHead>Deleted</TableHead>
                  <TableHead><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((task) => (
                  <TableRow key={task.id} className="[&>td:first-child]:pl-4">
                    <TableCell className="max-w-96">
                      <span className="flex items-baseline gap-2.5">
                        <span className="w-14 shrink-0 font-mono text-xs text-muted-foreground">{task.key}</span>
                        <span className="truncate font-medium" title={task.title}>{task.title}</span>
                      </span>
                    </TableCell>
                    <TableCell className="max-w-44 truncate text-muted-foreground">{task.project.name}</TableCell>
                    <TableCell>{task.deletedBy?.name ?? "Unknown"}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDateTime(task.deletedAt)}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" aria-label={`Restore ${task.key}`} disabled={restoreTask.isPending} onClick={() => restoreTask.mutate(task.id)}>
                        <RotateCcw aria-hidden />
                        Restore
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {data.total > PAGE_SIZE && <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />}
          </>
        )}
      </Panel>
    </>
  );
}
