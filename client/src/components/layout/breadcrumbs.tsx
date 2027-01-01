// Path to the current page in the top bar.

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { useEmployee } from "@/hooks/use-employees";
import { useProject } from "@/hooks/use-projects";
import { useTask } from "@/hooks/use-tasks";
import { usePermission } from "@/providers/session-provider";

import { getSectionLabel } from "./navigation";

function ProjectName({ id }: { id: string }) {
  const { data } = useProject(id);
  return data?.name ?? "Project";
}

function TaskKey({ id }: { id: string }) {
  const { data } = useTask(id);
  return data?.key ?? "Task";
}

function EmployeeName({ id }: { id: string }) {
  const { data } = useEmployee(id, usePermission("user:read"));
  return data?.name ?? "Employee";
}

const DETAIL_NAMES: Record<string, ComponentType<{ id: string }>> = {
  projects: ProjectName,
  tasks: TaskKey,
  team: EmployeeName,
};

export function Breadcrumbs() {
  const [section, id] = usePathname().split("/").filter(Boolean);
  const DetailName = DETAIL_NAMES[section ?? ""];
  const sectionHref = `/${section ?? ""}`;
  const sectionLabel = getSectionLabel(sectionHref);

  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {id && DetailName ? (
          <>
            <BreadcrumbItem className="hidden sm:block">
              <BreadcrumbLink render={<Link href={sectionHref} />}>{sectionLabel}</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="hidden sm:block" />
            <BreadcrumbItem className="min-w-0">
              <BreadcrumbPage className="truncate font-medium">
                <DetailName id={id} />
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
