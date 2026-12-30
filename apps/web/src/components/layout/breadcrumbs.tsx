"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { useProject } from "@/hooks/use-projects";
import { useTask } from "@/hooks/use-tasks";

import { getSectionLabel } from "./navigation";

function ProjectName({ id }: { id: string }) {
  const { data } = useProject(id);
  return data?.name ?? "Project";
}

function TaskKey({ id }: { id: string }) {
  const { data } = useTask(id);
  return data?.key ?? "Task";
}

export function Breadcrumbs() {
  const [section, id] = usePathname().split("/").filter(Boolean);
  const sectionHref = `/${section ?? ""}`;
  const sectionLabel = getSectionLabel(sectionHref);

  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {id ? (
          <>
            <BreadcrumbItem className="hidden sm:block">
              <BreadcrumbLink render={<Link href={sectionHref} />}>{sectionLabel}</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="hidden sm:block" />
            <BreadcrumbItem className="min-w-0">
              <BreadcrumbPage className="truncate font-medium">
                {section === "projects" ? <ProjectName id={id} /> : <TaskKey id={id} />}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </>
        ) : (
          <BreadcrumbItem>
            <BreadcrumbPage className="font-medium">{sectionLabel}</BreadcrumbPage>
          </BreadcrumbItem>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
