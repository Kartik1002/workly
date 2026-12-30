import Link from "next/link";

import { ProjectStatusBadge } from "@/components/shared/badges";
import { ProgressBar } from "@/components/shared/progress-bar";
import { AvatarStack } from "@/components/shared/user-avatar";
import { formatDate } from "@/lib/dates";
import type { Project } from "@/types/project";

export function ProjectCard({ project }: { project: Project }) {
  return (
    <article className="relative flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-xs transition-colors focus-within:border-primary/50 hover:border-primary/50">
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs text-muted-foreground">{project.key}</span>
          <ProjectStatusBadge status={project.status} />
        </div>
        <h2 className="font-semibold">
          {/* The link covers the whole card but reads as just the project name. */}
          <Link href={`/projects/${project.id}`} className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring">
            {project.name}
          </Link>
        </h2>
        <p className="text-xs text-muted-foreground">{project.client}</p>
        <p className="line-clamp-2 pt-1 text-sm text-muted-foreground">{project.description}</p>
      </div>
      <div className="mt-auto space-y-1.5">
        <ProgressBar value={project.progress} label={`${project.name} progress`} />
        <p className="text-xs text-muted-foreground tabular-nums">{project.completedTaskCount} of {project.taskCount} tasks completed</p>
      </div>
      <div className="flex items-end justify-between gap-3 border-t pt-3 text-xs">
        <div>
          <p className="text-muted-foreground">Managed by {project.manager.name}</p>
          <p className="mt-0.5 text-muted-foreground">{formatDate(project.startDate)} to {formatDate(project.endDate)}</p>
        </div>
        <AvatarStack users={project.members} />
      </div>
    </article>
  );
}
