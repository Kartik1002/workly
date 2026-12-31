// One project as a card.

import type { Project } from "@workly/shared";
import Link from "next/link";

import { PriorityLabel, ProjectStatusBadge } from "@/components/shared/badges";
import { TaskProgress } from "@/components/shared/progress-bar";
import { AvatarStack } from "@/components/shared/user-avatar";

import { DeliveryDate } from "./project-dates";

export function ProjectCard({ project }: { project: Project }) {
  return (
    <article className="relative flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-xs transition-colors focus-within:border-primary/50 hover:border-primary/50">
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs text-muted-foreground">{project.key}</span>
          <ProjectStatusBadge status={project.status} />
        </div>
        <h2 className="font-semibold break-words">
          {/* The link covers the whole card but reads as just the project name. */}
          <Link href={`/projects/${project.id}`} className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring">
            {project.name}
          </Link>
        </h2>
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-xs text-muted-foreground">{project.client}</p>
          <PriorityLabel priority={project.priority} />
        </div>
        <p className="line-clamp-2 pt-1 text-sm text-muted-foreground">{project.description}</p>
      </div>
      <div className="mt-auto"><TaskProgress progress={project.progress} label={`${project.name} progress`} /></div>
      <div className="flex items-end justify-between gap-3 border-t pt-3 text-xs">
        <div className="space-y-1">
          <p className="text-muted-foreground">Managed by {project.manager.name}</p>
          <DeliveryDate project={project} />
        </div>
        <AvatarStack users={project.members} />
      </div>
    </article>
  );
}
