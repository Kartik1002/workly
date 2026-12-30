"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader, Panel } from "@/components/shared/page";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCanManage } from "@/hooks/use-session";
import { useDeletedTasks, useDeleteTaskPermanently, useRestoreTask } from "@/hooks/use-tasks";
import { daysUntil, formatTimestampDate, toDateString } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { DeletedTask } from "@/types/task";

const EXPIRING_SOON_DAYS = 5;

function Expiry({ expiresAt }: { expiresAt: string }) {
  const days = daysUntil(toDateString(new Date(expiresAt)));
  return (
    <>
      {formatTimestampDate(expiresAt)}
      <p className={cn("text-xs", days <= EXPIRING_SOON_DAYS ? "font-medium text-red-700" : "text-muted-foreground")}>
        {days <= 0 ? "Expires today" : `${days} ${days === 1 ? "day" : "days"} left`}
      </p>
    </>
  );
}

export function TrashView() {
  const canManage = useCanManage();
  const { data: tasks, error, refetch } = useDeletedTasks();
  const restoreTask = useRestoreTask();
  const deletePermanently = useDeleteTaskPermanently();
  const [taskToDelete, setTaskToDelete] = useState<DeletedTask>();
  const [isConfirming, setIsConfirming] = useState(false);

  return (
    <>
      <PageHeader title="Trash" description="Deleted tasks can be restored for 30 days." />
      <Panel>
        {!tasks ? (
          error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows rows={3} />
        ) : tasks.length === 0 ? (
          <EmptyState icon={Trash2} title="The trash is empty" description="Deleted tasks appear here." />
        ) : (
          <Table className="min-w-4xl">
            <TableHeader>
              <TableRow className="hover:bg-transparent [&>th]:h-9 [&>th]:text-xs [&>th]:text-muted-foreground [&>th:first-child]:pl-4">
                <TableHead>Task</TableHead>
                <TableHead>Deleted by</TableHead>
                <TableHead>Deleted</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasks.map((task) => (
                <TableRow key={task.id} className="[&>td:first-child]:pl-4">
                  <TableCell>
                    <p className="font-medium">{task.title}</p>
                    <p className="text-xs text-muted-foreground"><span className="font-mono">{task.key}</span> · {task.project.name}</p>
                  </TableCell>
                  <TableCell>{task.deletedBy.name}</TableCell>
                  <TableCell>{formatTimestampDate(task.deletedAt)}</TableCell>
                  <TableCell><Expiry expiresAt={task.expiresAt} /></TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" size="sm" aria-label={`Restore ${task.key}`} disabled={restoreTask.isPending} onClick={() => restoreTask.mutate(task.id)}>
                        <RotateCcw aria-hidden />
                        Restore
                      </Button>
                      {canManage && (
                        <Button
                          variant="destructive"
                          size="sm"
                          aria-label={`Delete ${task.key} permanently`}
                          onClick={() => {
                            setTaskToDelete(task);
                            setIsConfirming(true);
                          }}
                        >
                          Delete permanently
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
      <ConfirmDialog
        open={isConfirming}
        onOpenChange={setIsConfirming}
        title={`Permanently delete ${taskToDelete?.key ?? "this task"}?`}
        description={`“${taskToDelete?.title ?? ""}” and its comments, files and history will be removed. This cannot be undone.`}
        confirmLabel="Delete permanently"
        isPending={deletePermanently.isPending}
        onConfirm={() => {
          if (taskToDelete) deletePermanently.mutate(taskToDelete.id, { onSettled: () => setIsConfirming(false) });
        }}
      />
    </>
  );
}
