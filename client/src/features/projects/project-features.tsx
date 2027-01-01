// Deliverables of a project with their progress.

"use client";

import type { Feature, Project } from "@workly/shared";
import { Package, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { DeliveryStatusBadge, StatusDot } from "@/components/shared/badges";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Panel } from "@/components/shared/page";
import { TaskProgress } from "@/components/shared/progress-bar";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { useDeleteFeature, useFeatures, useMilestones } from "@/hooks/use-projects";
import { TASK_STATUS_META } from "@/lib/task-meta";
import { useCurrentUser, usePermission } from "@/providers/session-provider";

import { FeatureDialog } from "./feature-dialog";

function FeatureTasks({ tasks }: { tasks: Feature["tasks"] }) {
  if (tasks.length === 0) return null;
  return (
    <ul className="space-y-1 text-xs">
      {tasks.map((task) => (
        <li key={task.id} className="flex items-center gap-2">
          <StatusDot color={TASK_STATUS_META[task.status].color} />
          <span className="font-mono text-muted-foreground">{task.key}</span>
          <Link href={`/tasks/${task.id}`} className="min-w-0 truncate hover:text-primary hover:underline" title={task.title}>{task.title}</Link>
          <span className="shrink-0 text-muted-foreground">{TASK_STATUS_META[task.status].label}</span>
        </li>
      ))}
    </ul>
  );
}

export function ProjectFeatures({ project }: { project: Project }) {
  const canPlan = usePermission("milestone:manage") && !project.isArchived;
  const canDelete = !useCurrentUser().organization.isDemo;
  const { data: features, error, refetch } = useFeatures(project.id);
  const { data: milestones } = useMilestones(project.id);
  const deleteFeature = useDeleteFeature(project.id);
  const [dialog, setDialog] = useState<{ feature?: Feature }>();
  const [toDelete, setToDelete] = useState<Feature>();

  return (
    <Panel
      title="Features and deliverables"
      description="What the client receives"
      action={
        canPlan && <Button size="sm" disabled={!milestones} onClick={() => setDialog({})}><Plus aria-hidden />Add feature</Button>
      }
    >
      {!features ? (
        error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows />
      ) : features.length === 0 ? (
        <EmptyState icon={Package} title="No features yet" />
      ) : (
        <ul className="divide-y border-t">
          {features.map((feature) => (
            <li key={feature.id} className="grid items-start gap-x-6 gap-y-3 p-4 text-sm md:grid-cols-[minmax(0,1fr)_12rem_auto]">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-medium break-words">{feature.name}</h3>
                  <DeliveryStatusBadge status={feature.status} />
                  {feature.milestone && <span className="text-xs text-muted-foreground">for {feature.milestone.name}</span>}
                </div>
                {feature.description && <p className="break-words whitespace-pre-line text-muted-foreground">{feature.description}</p>}
                <FeatureTasks tasks={feature.tasks} />
              </div>
              <TaskProgress progress={feature.progress} label={`${feature.name} progress`} />
              {canPlan && (
                <div className="flex">
                  <Button variant="ghost" size="icon-sm" aria-label={`Edit ${feature.name}`} disabled={!milestones} onClick={() => setDialog({ feature })}><Pencil aria-hidden /></Button>
                  {canDelete && <Button variant="ghost" size="icon-sm" aria-label={`Delete ${feature.name}`} onClick={() => setToDelete(feature)}><Trash2 aria-hidden /></Button>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {dialog && <FeatureDialog projectId={project.id} milestones={milestones ?? []} feature={dialog.feature} onClose={() => setDialog(undefined)} />}
      {toDelete && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setToDelete(undefined)}
          title={`Delete the feature ${toDelete.name}?`}
          description="Its tasks stay in the project, without a feature. This cannot be undone."
          confirmLabel="Delete"
          isPending={deleteFeature.isPending}
          onConfirm={() => deleteFeature.mutate(toDelete.id, { onSuccess: () => setToDelete(undefined) })}
        />
      )}
    </Panel>
  );
}
