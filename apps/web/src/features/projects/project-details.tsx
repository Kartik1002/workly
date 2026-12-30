"use client";

import { useParams } from "next/navigation";
import type { ReactNode } from "react";

import { ProjectStatusBadge } from "@/components/shared/badges";
import { PageHeader, Panel } from "@/components/shared/page";
import { ProgressBar } from "@/components/shared/progress-bar";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { AvatarStack, UserLine } from "@/components/shared/user-avatar";
import { TasksView } from "@/features/tasks/tasks-view";
import { useProject } from "@/hooks/use-projects";
import { formatDate } from "@/lib/dates";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2 text-sm">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function ProjectDetails() {
  const { projectId } = useParams<{ projectId: string }>();
  const { data: project, error, refetch } = useProject(projectId);

  if (!project) {
    return <Panel>{error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows />}</Panel>;
  }

  return (
    <>
      <PageHeader title={project.name} description={project.description} actions={<ProjectStatusBadge status={project.status} />} />
      <Panel>
        <dl className="grid gap-5 p-4 sm:grid-cols-2 xl:grid-cols-5">
          <Fact label="Progress">
            <ProgressBar value={project.progress} label={`${project.name} progress`} />
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">{project.completedTaskCount} of {project.taskCount} tasks completed</p>
          </Fact>
          <Fact label="Client">{project.client}</Fact>
          <Fact label="Project manager"><UserLine user={project.manager} /></Fact>
          <Fact label="Team"><AvatarStack users={project.members} max={6} /></Fact>
          <Fact label="Schedule">{formatDate(project.startDate)} to {formatDate(project.endDate)}</Fact>
        </dl>
      </Panel>
      <TasksView projectId={project.id} initialView="board" />
    </>
  );
}
