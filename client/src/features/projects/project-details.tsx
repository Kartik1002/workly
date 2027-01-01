// Page of one project with its tabs. Buttons depend on what the API says the person may do.

"use client";

import type { ProjectDetails as Details } from "@workly/shared";
import { Archive, ArchiveRestore, CalendarClock, Pencil } from "lucide-react";
import { useParams } from "next/navigation";
import { type ReactNode, useState } from "react";

import { PriorityLabel, ProjectStatusBadge } from "@/components/shared/badges";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { SelectField } from "@/components/shared/fields";
import { PageHeader, Panel } from "@/components/shared/page";
import { TaskProgress } from "@/components/shared/progress-bar";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { AvatarStack, UserLine } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TasksView } from "@/features/tasks/tasks-view";
import { useProject, useUpdateProject } from "@/hooks/use-projects";
import { formatDate, formatTimestampDate } from "@/lib/dates";
import { PROJECT_STATUS_OPTIONS } from "@/lib/task-meta";
import { usePermission } from "@/providers/session-provider";

import { DatesDialog } from "./dates-dialog";
import { DeadlineHistory, UpcomingDeadlines } from "./deadlines";
import { ProjectActivityPanel } from "./project-activity";
import { DeliveryDate } from "./project-dates";
import { ProjectDialog } from "./project-dialog";
import { ProjectFeatures } from "./project-features";
import { ProjectMilestones } from "./project-milestones";
import { ProjectTeam } from "./project-team";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1.5 text-sm">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function ProjectActions({ project }: { project: Details }) {
  const update = useUpdateProject(project.id);
  const archive = useUpdateProject(project.id, project.isArchived ? "Project restored" : "Project archived");
  const [dialog, setDialog] = useState<"edit" | "dates" | "archive">();
  const close = () => setDialog(undefined);

  if (project.isArchived) {
    return (
      <>
        <ProjectStatusBadge status={project.status} />
        <Button disabled={archive.isPending} onClick={() => archive.mutate({ isArchived: false })}><ArchiveRestore aria-hidden />Restore</Button>
      </>
    );
  }
  return (
    <>
      <SelectField label="Project status" value={project.status} options={PROJECT_STATUS_OPTIONS} disabled={update.isPending} onChange={(status) => update.mutate({ status })} />
      <Button variant="outline" onClick={() => setDialog("edit")}><Pencil aria-hidden />Edit</Button>
      <Button variant="outline" onClick={() => setDialog("dates")}><CalendarClock aria-hidden />Revise dates</Button>
      <Button variant="outline" onClick={() => setDialog("archive")}><Archive aria-hidden />Archive</Button>
      {dialog === "edit" && <ProjectDialog project={project} onClose={close} />}
      {dialog === "dates" && <DatesDialog project={project} onClose={close} />}
      <ConfirmDialog
        open={dialog === "archive"}
        onOpenChange={(open) => !open && close()}
        title={`Archive ${project.name}?`}
        description="It leaves the project list and workload figures and becomes read-only. You can restore it at any time."
        confirmLabel="Archive"
        isPending={archive.isPending}
        onConfirm={() => archive.mutate({ isArchived: true }, { onSuccess: close })}
      />
    </>
  );
}

export function ProjectDetails() {
  const { projectId } = useParams<{ projectId: string }>();
  const canEdit = usePermission("project:update");
  const { data: project, error, refetch } = useProject(projectId);

  if (!project) {
    return <Panel>{error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows rows={8} />}</Panel>;
  }

  return (
    <>
      <PageHeader
        title={project.name}
        description={`${project.key} · ${project.client}`}
        actions={canEdit ? <ProjectActions project={project} /> : <ProjectStatusBadge status={project.status} />}
      />
      {project.archivedAt && (
        <p role="status" className="rounded-lg border bg-muted px-4 py-2.5 text-sm">
          Archived on {formatTimestampDate(project.archivedAt)}. It can be read, but not changed.
        </p>
      )}
      <Panel>
        {project.description && <p className="max-w-prose px-4 pt-4 text-sm break-words whitespace-pre-line">{project.description}</p>}
        <dl className="grid gap-5 p-4 sm:grid-cols-2 lg:grid-cols-3">
          <Fact label="Progress"><TaskProgress progress={project.progress} label={`${project.name} progress`} /></Fact>
          <Fact label="Delivery date">
            <DeliveryDate project={project} />
            {project.originalEndDate !== project.endDate && <p className="mt-0.5 text-xs text-muted-foreground">Originally {formatDate(project.originalEndDate)}</p>}
          </Fact>
          <Fact label="Start date">{formatDate(project.startDate)}</Fact>
          <Fact label="Priority"><PriorityLabel priority={project.priority} /></Fact>
          <Fact label="Project manager"><UserLine user={project.manager} /></Fact>
          <Fact label="Team"><AvatarStack users={project.members} max={6} /></Fact>
        </dl>
      </Panel>
      {/* The key resets pages and open dialogs when switching to another project. */}
      <Tabs key={project.id} defaultValue="overview" className="gap-4">
        <div className="overflow-x-auto">
          <TabsList aria-label="Project sections">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="team">Team</TabsTrigger>
            <TabsTrigger value="milestones">Milestones</TabsTrigger>
            <TabsTrigger value="features">Features</TabsTrigger>
            <TabsTrigger value="tasks">Tasks</TabsTrigger>
            <TabsTrigger value="deadlines">Deadlines</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="overview">
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <UpcomingDeadlines projectId={project.id} />
            <ProjectActivityPanel projectId={project.id} />
          </div>
        </TabsContent>
        <TabsContent value="team"><ProjectTeam projectId={project.id} isArchived={project.isArchived} /></TabsContent>
        <TabsContent value="milestones"><ProjectMilestones project={project} /></TabsContent>
        <TabsContent value="features"><ProjectFeatures project={project} /></TabsContent>
        <TabsContent value="tasks"><TasksView projectId={project.id} /></TabsContent>
        <TabsContent value="deadlines"><DeadlineHistory projectId={project.id} /></TabsContent>
      </Tabs>
    </>
  );
}
