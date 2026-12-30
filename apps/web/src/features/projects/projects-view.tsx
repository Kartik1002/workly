"use client";

import { FolderKanban, LayoutGrid, List } from "lucide-react";
import { useState } from "react";

import { FilterSelect, SearchInput } from "@/components/shared/fields";
import { PageHeader, Panel } from "@/components/shared/page";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useProjects } from "@/hooks/use-projects";
import { PROJECT_STATUS_OPTIONS } from "@/lib/task-meta";
import { usePermission } from "@/providers/session-provider";
import type { ProjectStatus } from "@/types/project";

import { CreateProjectButton } from "./create-project-dialog";
import { ProjectCard } from "./project-card";
import { ProjectTable } from "./project-table";

type View = "grid" | "list";

export function ProjectsView() {
  const canCreate = usePermission("project:create");
  const [view, setView] = useState<View>("grid");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ProjectStatus>();
  const { data: projects, error, isPending, refetch } = useProjects({ search: useDebouncedValue(search), status });

  return (
    <>
      <PageHeader title="Projects" description="Client work, delivery dates and progress." actions={canCreate && <CreateProjectButton />} />
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput label="Search projects" value={search} onChange={setSearch} />
        <FilterSelect label="Status" allLabel="All statuses" value={status} options={PROJECT_STATUS_OPTIONS} onChange={setStatus} />
        <Tabs value={view} onValueChange={(next: View) => setView(next)} className="ml-auto">
          <TabsList aria-label="View">
            <TabsTrigger value="grid"><LayoutGrid aria-hidden />Grid</TabsTrigger>
            <TabsTrigger value="list"><List aria-hidden />List</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      {error ? (
        <Panel><ErrorState error={error} onRetry={() => void refetch()} /></Panel>
      ) : isPending ? (
        <Panel><LoadingRows /></Panel>
      ) : projects.length === 0 ? (
        <Panel><EmptyState icon={FolderKanban} title="No projects found" description="Change the search or the status filter." /></Panel>
      ) : view === "grid" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => <ProjectCard key={project.id} project={project} />)}
        </div>
      ) : (
        <Panel><ProjectTable projects={projects} /></Panel>
      )}
    </>
  );
}
