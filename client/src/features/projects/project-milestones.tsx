// Milestones of a project with their progress.

"use client";

import type { Milestone, Project } from "@workly/shared";
import { Flag, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { DeliveryStatusBadge } from "@/components/shared/badges";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DueDate } from "@/components/shared/due-date";
import { Panel } from "@/components/shared/page";
import { TaskProgress } from "@/components/shared/progress-bar";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { useDeleteMilestone, useMilestones } from "@/hooks/use-projects";
import { formatDate, formatShortDate } from "@/lib/dates";
import { useCurrentUser, usePermission } from "@/providers/session-provider";

import { MilestoneDialog } from "./milestone-dialog";

function MilestoneDates({ milestone }: { milestone: Milestone }) {
  const { startDate, dueDate, originalDueDate, completedOn } = milestone;
  return (
    <div className="space-y-0.5 text-xs text-muted-foreground">
      <DueDate date={dueDate} isCompleted={completedOn !== null} />
      {startDate && <p>Starts {formatShortDate(startDate)}</p>}
      {originalDueDate !== dueDate && <p>Originally {formatShortDate(originalDueDate)}</p>}
      {completedOn && <p>Completed {formatDate(completedOn)}</p>}
    </div>
  );
}

export function ProjectMilestones({ project }: { project: Project }) {
  const canPlan = usePermission("milestone:manage") && !project.isArchived;
  const canDelete = !useCurrentUser().organization.isDemo;
  const { data: milestones, error, refetch } = useMilestones(project.id);
  const deleteMilestone = useDeleteMilestone(project.id);
  const [dialog, setDialog] = useState<{ milestone?: Milestone }>();
  const [toDelete, setToDelete] = useState<Milestone>();

  return (
    <Panel
      title="Milestones"
      action={canPlan && <Button size="sm" onClick={() => setDialog({})}><Plus aria-hidden />Add milestone</Button>}
    >
      {!milestones ? (
        error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows />
      ) : milestones.length === 0 ? (
        <EmptyState icon={Flag} title="No milestones yet" />
      ) : (
        <ul className="divide-y border-t">
          {milestones.map((milestone) => (
            <li key={milestone.id} className="grid items-start gap-x-6 gap-y-3 p-4 text-sm md:grid-cols-[minmax(0,1fr)_10rem_12rem_auto]">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-medium break-words">{milestone.name}</h3>
                  <DeliveryStatusBadge status={milestone.status} />
                </div>
                {milestone.description && <p className="break-words whitespace-pre-line text-muted-foreground">{milestone.description}</p>}
                <p className="text-xs text-muted-foreground">
                  {milestone.owner ? `Owned by ${milestone.owner.name}` : "No owner"}
                  {milestone.featureCount > 0 && `, ${milestone.featureCount} ${milestone.featureCount === 1 ? "feature" : "features"}`}
                </p>
              </div>
              <MilestoneDates milestone={milestone} />
              <TaskProgress progress={milestone.progress} label={`${milestone.name} progress`} />
              {canPlan && (
                <div className="flex">
                  <Button variant="ghost" size="icon-sm" aria-label={`Edit ${milestone.name}`} onClick={() => setDialog({ milestone })}><Pencil aria-hidden /></Button>
                  {canDelete && <Button variant="ghost" size="icon-sm" aria-label={`Delete ${milestone.name}`} onClick={() => setToDelete(milestone)}><Trash2 aria-hidden /></Button>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {dialog && <MilestoneDialog projectId={project.id} team={project.members} milestone={dialog.milestone} onClose={() => setDialog(undefined)} />}
      {toDelete && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setToDelete(undefined)}
          title={`Delete the milestone ${toDelete.name}?`}
          description="Its features and tasks stay in the project, without a milestone. Its deadline history is deleted. This cannot be undone."
          confirmLabel="Delete"
          isPending={deleteMilestone.isPending}
          onConfirm={() => deleteMilestone.mutate(toDelete.id, { onSuccess: () => setToDelete(undefined) })}
        />
      )}
    </Panel>
  );
}
