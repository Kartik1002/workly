"use client";

import { BOARD_COLUMN_LIMIT, BOARD_COLUMN_MAX, type TaskTypeKey } from "@workly/shared";
import { Columns3, List, ListTodo, X } from "lucide-react";
import { useState } from "react";

import { FilterSelect, SearchInput } from "@/components/shared/fields";
import { Panel } from "@/components/shared/page";
import { Pagination } from "@/components/shared/pagination";
import { AssigneeFilter, ProjectPicker } from "@/components/shared/search-picker";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useTaskBoard, useTasks } from "@/hooks/use-tasks";
import { type Option, PRIORITY_OPTIONS, TASK_STATUS_OPTIONS, TASK_TYPE_OPTIONS } from "@/lib/task-meta";
import { cn } from "@/lib/utils";
import type { TaskFilters, TaskPriority, TaskSort, TaskStatus } from "@/types/task";

import { KanbanBoard } from "./kanban-board";
import { TaskTable } from "./task-table";

type View = "list" | "board";

const PAGE_SIZE = 10;
const BOARD_STEP = 50;

/** What the filter controls hold. The pickers also need the name of what was chosen. */
interface Choices {
  search: string;
  status?: TaskStatus;
  type?: TaskTypeKey;
  priority?: TaskPriority;
  project?: Option;
  assignee?: Option;
  dueFrom: string;
  dueTo: string;
}

const NO_CHOICES: Choices = { search: "", dueFrom: "", dueTo: "" };

function DateFilter({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground">
      {label}
      <Input type="date" className="w-auto bg-card text-foreground" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function TaskList({ filters, status, showProject }: { filters: TaskFilters; status: TaskStatus | undefined; showProject: boolean }) {
  const [sort, setSort] = useState<TaskSort>({ by: "createdAt", direction: "desc" });
  const [page, setPage] = useState(1);
  const { data, error, isPlaceholderData, refetch } = useTasks({ ...filters, status, sortBy: sort.by, sortDirection: sort.direction, page, pageSize: PAGE_SIZE });

  // A new filter gives different results, so return to the first page.
  const filterKey = JSON.stringify([filters, status]);
  const [shownKey, setShownKey] = useState(filterKey);
  if (filterKey !== shownKey) {
    setShownKey(filterKey);
    setPage(1);
  }

  // Deleting or finishing the last task of the last page leaves that page empty.
  const lastPage = data && Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  if (lastPage && page > lastPage) setPage(lastPage);

  return (
    <Panel className={cn("transition-opacity", isPlaceholderData && "opacity-60")}>
      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <LoadingRows rows={8} />
      ) : data.total === 0 ? (
        <EmptyState icon={ListTodo} title="No tasks found" description="Change the search or the filters." />
      ) : (
        <>
          <TaskTable
            tasks={data.items}
            showProject={showProject}
            sort={sort}
            onSortChange={(next) => {
              setSort(next);
              setPage(1);
            }}
          />
          <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />
        </>
      )}
    </Panel>
  );
}

function TaskBoardView({ filters }: { filters: TaskFilters }) {
  const [limit, setLimit] = useState(BOARD_COLUMN_LIMIT);
  const { data, error, isPlaceholderData, refetch } = useTaskBoard(filters, limit);

  if (error || !data) {
    return <Panel>{error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows rows={8} />}</Panel>;
  }
  return (
    <div className={cn("transition-opacity", isPlaceholderData && "opacity-60")}>
      <KanbanBoard board={data} limit={limit} onShowMore={() => setLimit(Math.min(limit + BOARD_STEP, BOARD_COLUMN_MAX))} />
    </div>
  );
}

interface TasksViewProps {
  /** Limits the view to one project and hides the project filter. */
  projectId?: string;
  /** Limits the view to work the signed-in person takes part in. */
  mine?: boolean;
}

export function TasksView({ projectId, mine }: TasksViewProps) {
  const [view, setView] = useState<View>("list");
  const [choices, setChoices] = useState(NO_CHOICES);
  const { status, type, priority, project, assignee, dueFrom, dueTo } = choices;
  const search = useDebouncedValue(choices.search.trim());
  const isBoard = view === "board";
  const isFiltered = Object.values({ ...choices, status: isBoard ? undefined : status }).some(Boolean);
  const change = (next: Partial<Choices>) => setChoices({ ...choices, ...next });

  const filters: TaskFilters = {
    search,
    type,
    priority,
    projectId: projectId ?? project?.value,
    assigneeId: assignee?.value,
    mine,
    dueFrom: dueFrom || undefined,
    dueTo: dueTo || undefined,
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput label="Search title or key" value={choices.search} onChange={(value) => change({ search: value })} />
        {/* The board's columns already separate the statuses. */}
        {!isBoard && <FilterSelect label="Status" allLabel="All statuses" value={status} options={TASK_STATUS_OPTIONS} onChange={(value) => change({ status: value })} />}
        <FilterSelect label="Priority" allLabel="All priorities" value={priority} options={PRIORITY_OPTIONS} onChange={(value) => change({ priority: value })} />
        <FilterSelect label="Type" allLabel="All types" value={type} options={TASK_TYPE_OPTIONS} onChange={(value) => change({ type: value })} />
        {!projectId && <ProjectPicker className="w-44" placeholder="All projects" value={project} onChange={(value) => change({ project: value })} />}
        <AssigneeFilter className="w-40" projectId={projectId ?? project?.value} value={assignee} onChange={(value) => change({ assignee: value })} />
        <DateFilter label="Due from" value={dueFrom} onChange={(value) => change({ dueFrom: value })} />
        <DateFilter label="to" value={dueTo} onChange={(value) => change({ dueTo: value })} />
        {isFiltered && <Button variant="ghost" size="sm" onClick={() => setChoices(NO_CHOICES)}><X aria-hidden />Clear</Button>}
        <Tabs value={view} onValueChange={(next: View) => setView(next)} className="ml-auto">
          <TabsList aria-label="View">
            <TabsTrigger value="list"><List aria-hidden />List</TabsTrigger>
            <TabsTrigger value="board"><Columns3 aria-hidden />Board</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      {isBoard ? (
        <TaskBoardView filters={filters} />
      ) : (
        <TaskList filters={filters} status={status} showProject={!projectId} />
      )}
    </div>
  );
}
