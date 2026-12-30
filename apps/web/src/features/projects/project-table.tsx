import Link from "next/link";

import { ProjectStatusBadge } from "@/components/shared/badges";
import { ProgressBar } from "@/components/shared/progress-bar";
import { AvatarStack } from "@/components/shared/user-avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/dates";
import type { Project } from "@/types/project";

export function ProjectTable({ projects }: { projects: Project[] }) {
  return (
    <Table className="min-w-4xl">
      <TableHeader>
        <TableRow className="hover:bg-transparent [&>th]:h-9 [&>th]:text-xs [&>th]:text-muted-foreground [&>th:first-child]:pl-4">
          <TableHead>Project</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="w-44">Progress</TableHead>
          <TableHead>Manager</TableHead>
          <TableHead>Team</TableHead>
          <TableHead>Start</TableHead>
          <TableHead>End</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {projects.map((project) => (
          <TableRow key={project.id} className="[&>td:first-child]:pl-4">
            <TableCell>
              <Link href={`/projects/${project.id}`} className="font-medium hover:text-primary">{project.name}</Link>
              <p className="text-xs text-muted-foreground">{project.client}</p>
            </TableCell>
            <TableCell><ProjectStatusBadge status={project.status} /></TableCell>
            <TableCell><ProgressBar value={project.progress} label={`${project.name} progress`} /></TableCell>
            <TableCell>{project.manager.name}</TableCell>
            <TableCell><AvatarStack users={project.members} /></TableCell>
            <TableCell className="text-xs text-muted-foreground">{formatDate(project.startDate)}</TableCell>
            <TableCell className="text-xs text-muted-foreground">{formatDate(project.endDate)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
