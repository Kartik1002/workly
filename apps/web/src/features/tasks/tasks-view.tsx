"use client";

import { Columns3, List, ListTodo } from "lucide-react";
import { useState } from "react";

import { FilterSelect, SearchInput } from "@/components/shared/fields";
import { Panel } from "@/components/shared/page";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useProjects } from "@/hooks/use-projects";
import { useTasks } from "@/hooks/use-tasks";
import { useSamplePeople } from "@/hooks/use-sample-people";
import { PRIORITY_OPTIONS, TASK_STATUS_OPTIONS } from "@/lib/task-meta";
import { cn } from "@/lib/utils";
import type { TaskPriority, TaskStatus } from "@/types/task";

import { KanbanBoard } from "./kanban-board";
import { type TaskSort, TaskTable } from "./task-table";

type View = "list" | "board";

const PAGE_SIZE = 10;
/** The board shows every matching task at once. */
const BOARD_LIMIT = 200;

interface TasksViewProps {
  /** Limits the view to one person or project and hides the matching filter. */
  assigneeId?: string;
  projectId?: string;
  initialView?: View;
}

export function TasksView({ assigneeId, projectId, initialView = "list" }: TasksViewProps) {
  const [view, setView] = useState<View>(initialView);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<TaskStatus>();
  const [priority, setPriority] = useState<TaskPriority>();
  const [project, setProject] = useState<string>();
  const [assignee, setAssignee] = useState<string>();
  const [sort, setSort] = useState<TaskSort>({ by: "createdAt", direction: "desc" });
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search);

  const { data: projects = [] } = useProjects();
  const { data: members = [] } = useSamplePeople();
  const isBoard = view === "board";

  const { data, error, isPending, isPlaceholderData, refetch } = useTasks({
    search: debouncedSearch,
    // The board's columns already separate the statuses.
    status: isBoard ? undefined : status,
    priority,
    projectId: projectId ?? project,
    assigneeId: assigneeId ?? assignee,
    sortBy: sort.by,
    sortDirection: sort.direction,
    page: isBoard ? 1 : page,
    pageSize: isBoard ? BOARD_LIMIT : PAGE_SIZE,
  });

  /** A new filter gives different results, so return to the first page. */
  const withPageReset =
    <T,>(update: (value: T) => void) =>
    (value: T) => {
      update(value);
      setPage(1);
    };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput label="Search tasks" value={search} onChange={withPageReset(setSearch)} />
        {!isBoard && (
          <FilterSelect label="Status" allLabel="All statuses" value={status} options={TASK_STATUS_OPTIONS} onChange={withPageReset(setStatus)} />
        )}
        <FilterSelect label="Priority" allLabel="All priorities" value={priority} options={PRIORITY_OPTIONS} onChange={withPageReset(setPriority)} />
        {!projectId && (
          <FilterSelect
            label="Project"
            allLabel="All projects"
            value={project}
            options={projects.map(({ id, name }) => ({ value: id, label: name }))}
            onChange={withPageReset(setProject)}
          />
        )}
        {!assigneeId && (
          <FilterSelect
            label="Assignee"
            allLabel="Everyone"
            value={assignee}
            options={members.map(({ id, name }) => ({ value: id, label: name }))}
            onChange={withPageReset(setAssignee)}
          />
        )}
        <Tabs value={view} onValueChange={(next: View) => setView(next)} className="ml-auto">
          <TabsList aria-label="View">
            <TabsTrigger value="list"><List aria-hidden />List</TabsTrigger>
            <TabsTrigger value="board"><Columns3 aria-hidden />Board</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className={cn("transition-opacity", isPlaceholderData && "opacity-60")}>
        {error ? (
          <Panel><ErrorState error={error} onRetry={() => void refetch()} /></Panel>
        ) : isPending ? (
          <Panel><LoadingRows rows={8} /></Panel>
        ) : isBoard ? (
          <KanbanBoard tasks={data.items} />
        ) : (
          <Panel>
            {data.items.length === 0 ? (
              <EmptyState icon={ListTodo} title="No tasks found" description="Change the search or filters, or create a new task." />
            ) : (
              <TaskTable tasks={data.items} showProject={!projectId} sort={sort} onSortChange={withPageReset(setSort)} />
            )}
            <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />
          </Panel>
        )}
      </div>
    </div>
  );
}
