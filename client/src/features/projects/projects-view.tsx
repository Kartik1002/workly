// Project list with search, filters, sorting and pages, all done by the API.

"use client";

import { FolderKanban, LayoutGrid, List } from "lucide-react";
import { useState } from "react";

import { ExportButton } from "@/components/shared/export-button";
import { FilterSelect, SearchInput, SelectField } from "@/components/shared/fields";
import { PageHeader, Panel } from "@/components/shared/page";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useProjects } from "@/hooks/use-projects";
import { type Option, PRIORITY_OPTIONS, PROJECT_STATUS_OPTIONS } from "@/lib/task-meta";
import { cn } from "@/lib/utils";
import { usePermission } from "@/providers/session-provider";
import { projectExportPath } from "@/services/projects.service";
import type { ProjectSort, ProjectStatus } from "@/types/project";
import type { TaskPriority } from "@/types/task";

import { ProjectCard } from "./project-card";
import { CreateProjectButton } from "./project-dialog";
import { ProjectTable } from "./project-table";

type View = "grid" | "list";
type Shelf = "current" | "archived";

const PAGE_SIZE = 12;
const SHELF_OPTIONS: Option<Shelf>[] = [
  { value: "current", label: "Current projects" },
  { value: "archived", label: "Archived projects" },
];

export function ProjectsView() {
  const canCreate = usePermission("project:create");
  const [view, setView] = useState<View>("grid");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ProjectStatus>();
  const [priority, setPriority] = useState<TaskPriority>();
  const [shelf, setShelf] = useState<Shelf>("current");
  const [sort, setSort] = useState<ProjectSort>({ by: "name", direction: "asc" });
  const [page, setPage] = useState(1);
  const filters = {
    search: useDebouncedValue(search),
    status,
    priority,
    archived: shelf === "archived",
    sortBy: sort.by,
    sortDirection: sort.direction,
  };
  const { data, error, isPending, isPlaceholderData, refetch } = useProjects({ ...filters, page, pageSize: PAGE_SIZE });

  // The last project on the last page can disappear, for example when it is archived.
  const lastPage = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));
  if (data && !isPlaceholderData && page > lastPage) setPage(lastPage);

  /** A new filter gives different results, so return to the first page. */
  const withPageReset =
    <T,>(update: (value: T) => void) =>
    (value: T) => {
      update(value);
      setPage(1);
    };
  const isFiltered = search !== "" || status !== undefined || priority !== undefined;
  const pagination = data && data.total > PAGE_SIZE && (
    <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />
  );

  return (
    <>
      <PageHeader title="Projects" description="Client work, delivery dates and progress." actions={<><ExportButton path={projectExportPath(filters)} />{canCreate && <CreateProjectButton />}</>} />
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput label="Search projects" value={search} onChange={withPageReset(setSearch)} />
        <FilterSelect label="Status" allLabel="All statuses" value={status} options={PROJECT_STATUS_OPTIONS} onChange={withPageReset(setStatus)} />
        <FilterSelect label="Priority" allLabel="All priorities" value={priority} options={PRIORITY_OPTIONS} onChange={withPageReset(setPriority)} />
        <SelectField label="Archive" value={shelf} options={SHELF_OPTIONS} onChange={withPageReset(setShelf)} />
        <Tabs value={view} onValueChange={(next: View) => setView(next)} className="ml-auto">
          <TabsList aria-label="View">
            <TabsTrigger value="grid"><LayoutGrid aria-hidden />Grid</TabsTrigger>
            <TabsTrigger value="list"><List aria-hidden />List</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div className={cn("transition-opacity", isPlaceholderData && "opacity-60")}>
        {error ? (
          <Panel><ErrorState error={error} onRetry={() => void refetch()} /></Panel>
        ) : isPending ? (
          <Panel><LoadingRows /></Panel>
        ) : data.total === 0 ? (
          <Panel>
            <EmptyState
              icon={FolderKanban}
              title={shelf === "archived" ? "No archived projects found" : "No projects found"}
              description={isFiltered ? "Change the search or the filters." : canCreate ? "Create the first one with New project." : "You are not in any project yet."}
            />
          </Panel>
        ) : view === "grid" ? (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {data.items.map((project) => <ProjectCard key={project.id} project={project} />)}
            </div>
            {pagination}
          </div>
        ) : (
          <Panel>
            <ProjectTable projects={data.items} sort={sort} onSortChange={withPageReset(setSort)} />
            {pagination}
          </Panel>
        )}
      </div>
    </>
  );
}
