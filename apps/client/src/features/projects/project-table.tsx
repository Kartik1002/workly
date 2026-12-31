// Projects as a table that can be sorted.

import type { Project } from "@workly/shared";
import Link from "next/link";

import { PriorityLabel, ProjectStatusBadge } from "@/components/shared/badges";
import { TaskProgress } from "@/components/shared/progress-bar";
import { SortableHead } from "@/components/shared/sortable-head";
import { AvatarStack } from "@/components/shared/user-avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/dates";
import type { ProjectSort } from "@/types/project";

import { DeliveryDate } from "./project-dates";

interface ProjectTableProps {
  projects: Project[];
  sort: ProjectSort;
  onSortChange: (sort: ProjectSort) => void;
}

export function ProjectTable({ projects, sort, onSortChange }: ProjectTableProps) {
  const sorting = { sort, onSortChange };
  return (
    <Table className="min-w-5xl">
      <TableHeader>
        <TableRow className="hover:bg-transparent [&>th]:h-9 [&>th]:text-xs [&>th]:text-muted-foreground [&>th:first-child]:pl-4">
          <SortableHead field="name" label="Project" {...sorting} />
          <SortableHead field="status" label="Status" {...sorting} />
          <SortableHead field="priority" label="Priority" {...sorting} />
          <TableHead className="w-48">Progress</TableHead>
          <TableHead>Manager</TableHead>
          <TableHead>Team</TableHead>
          <SortableHead field="startDate" label="Start" {...sorting} />
          <SortableHead field="endDate" label="Delivery" {...sorting} />
        </TableRow>
      </TableHeader>
      <TableBody>
        {projects.map((project) => (
          <TableRow key={project.id} className="[&>td:first-child]:pl-4">
            <TableCell className="max-w-72">
              <Link href={`/projects/${project.id}`} className="block truncate font-medium hover:text-primary">{project.name}</Link>
              <p className="truncate text-xs text-muted-foreground"><span className="font-mono">{project.key}</span> · {project.client}</p>
            </TableCell>
            <TableCell><ProjectStatusBadge status={project.status} /></TableCell>
            <TableCell><PriorityLabel priority={project.priority} /></TableCell>
            <TableCell><TaskProgress progress={project.progress} label={`${project.name} progress`} /></TableCell>
            <TableCell>{project.manager.name}</TableCell>
            <TableCell><AvatarStack users={project.members} /></TableCell>
            <TableCell className="text-xs text-muted-foreground">{formatDate(project.startDate)}</TableCell>
            <TableCell><DeliveryDate project={project} /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
