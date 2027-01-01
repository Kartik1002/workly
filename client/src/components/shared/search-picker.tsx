// Fields that search people, projects and tasks through the API, so long lists are never loaded whole.

"use client";

import { UNASSIGNED } from "@workly/shared";
import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useEmployees } from "@/hooks/use-employees";
import { useProjectMembers, useProjects } from "@/hooks/use-projects";
import { useTasks } from "@/hooks/use-tasks";
import type { Option } from "@/lib/task-meta";
import { cn } from "@/lib/utils";
import { usePermission } from "@/providers/session-provider";

const RESULTS = 20;

interface PickerProps {
  id?: string;
  selected: Option[];
  onChange: (selected: Option[]) => void;
}

interface SearchPickerProps extends PickerProps {
  label: string;
  placeholder: string;
  search: string;
  onSearchChange: (search: string) => void;
  /** Undefined while loading. */
  results: Option[] | undefined;
  hasMore: boolean;
  error: Error | null;
  /** Choosing an option replaces the previous one and closes the list. */
  isSingle?: boolean;
  className?: string;
}

/** Like MultiSelect, for lists that are too long to load at once: the API does the searching. */
function SearchPicker({ id, label, placeholder, selected, onChange, search, onSearchChange, results, hasMore, error, isSingle = false, className }: SearchPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const chosen = new Set(selected.map((option) => option.value));
  // Chosen options stay visible on top, so they can be removed without searching for them.
  const shown = search ? (results ?? []) : [...selected, ...(results ?? []).filter((option) => !chosen.has(option.value))];
  const names = selected.map((option) => option.label).join(", ");

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) onSearchChange("");
  };
  const toggle = (option: Option) => {
    if (chosen.has(option.value)) onChange(selected.filter((item) => item.value !== option.value));
    else onChange(isSingle ? [option] : [...selected, option]);
    if (isSingle) handleOpenChange(false);
  };

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <Button id={id} type="button" variant="outline" aria-label={`${label}: ${names || "none selected"}`} className={cn("w-full justify-between bg-card font-normal", className)} />
        }
      >
        <span className={cn("truncate", !names && "text-muted-foreground")}>{names || placeholder}</span>
        <ChevronDown aria-hidden className="text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <Command shouldFilter={false}>
          <CommandInput placeholder={`Find ${label.toLowerCase()}`} value={search} onValueChange={onSearchChange} maxLength={100} />
          <CommandList>
            {error && <p role="alert" className="p-3 text-sm text-muted-foreground">{error.message}</p>}
            {!error && shown.length === 0 && (
              <p className="p-3 text-center text-sm text-muted-foreground">{results ? "Nothing matches." : "Searching…"}</p>
            )}
            {shown.map((option) => {
              const isSelected = chosen.has(option.value);
              return (
                <CommandItem
                  key={option.value}
                  value={option.value}
                  data-checked={isSelected}
                  aria-label={`${option.label}${isSelected ? ", selected" : ""}`}
                  onSelect={() => toggle(option)}
                >
                  <span className="truncate">{option.label}</span>
                </CommandItem>
              );
            })}
            {hasMore && <p className="px-3 py-2 text-xs text-muted-foreground">Type to find more.</p>}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export function EmployeePicker(props: PickerProps) {
  const [search, setSearch] = useState("");
  const { data, error } = useEmployees({ search: useDebouncedValue(search.trim()), status: "ACTIVE", pageSize: RESULTS });
  return (
    <SearchPicker
      {...props}
      label="Team members"
      placeholder="Choose people"
      search={search}
      onSearchChange={setSearch}
      results={data?.items.map((user) => ({ value: user.id, label: user.name }))}
      hasMore={(data?.total ?? 0) > RESULTS}
      error={error}
    />
  );
}

interface ProjectTaskPickerProps extends PickerProps {
  projectId: string;
  placeholder?: string;
  isSingle?: boolean;
  /** Tasks that cannot be chosen. */
  excludedIds?: string[];
}

export function ProjectTaskPicker({ projectId, placeholder = "Choose tasks", excludedIds = [], ...props }: ProjectTaskPickerProps) {
  const [search, setSearch] = useState("");
  const { data, error } = useTasks({ projectId, search: useDebouncedValue(search.trim()), pageSize: RESULTS });
  return (
    <SearchPicker
      {...props}
      label="Tasks"
      placeholder={placeholder}
      search={search}
      onSearchChange={setSearch}
      results={data?.items.filter(({ id }) => !excludedIds.includes(id)).map((task) => ({ value: task.id, label: `${task.key} ${task.title}` }))}
      hasMore={(data?.total ?? 0) > RESULTS}
      error={error}
    />
  );
}

interface SinglePickerProps {
  id?: string;
  value: Option | undefined;
  onChange: (value: Option | undefined) => void;
  placeholder?: string;
  className?: string;
}

/** Projects the signed-in person can see, without archived ones. */
export function ProjectPicker({ value, onChange, placeholder = "Choose a project", ...props }: SinglePickerProps) {
  const [search, setSearch] = useState("");
  const { data, error } = useProjects({ search: useDebouncedValue(search.trim()), pageSize: RESULTS });
  return (
    <SearchPicker
      {...props}
      isSingle
      label="Project"
      placeholder={placeholder}
      selected={value ? [value] : []}
      onChange={([option]) => onChange(option)}
      search={search}
      onSearchChange={setSearch}
      results={data?.items.map((project) => ({ value: project.id, label: project.name }))}
      hasMore={(data?.total ?? 0) > RESULTS}
      error={error}
    />
  );
}

/** Offers everyone in the company, or only the project's team to those who may not see employees. */
export function AssigneeFilter({ projectId, value, onChange, ...props }: SinglePickerProps & { projectId?: string }) {
  const canSeePeople = usePermission("user:read");
  const [search, setSearch] = useState("");
  const query = useDebouncedValue(search.trim());
  const employees = useEmployees({ search: query, pageSize: RESULTS }, canSeePeople);
  const team = useProjectMembers(projectId ?? "", !canSeePeople && projectId !== undefined);

  if (!canSeePeople && !projectId) return null;
  const people = canSeePeople
    ? employees.data?.items
    : team.data?.map((member) => member.user).filter((user) => user.name.toLowerCase().includes(query.toLowerCase()));
  const nobody = query ? [] : [{ value: UNASSIGNED, label: "Unassigned" }];
  return (
    <SearchPicker
      {...props}
      isSingle
      label="Assignee"
      placeholder="Everyone"
      selected={value ? [value] : []}
      onChange={([option]) => onChange(option)}
      search={search}
      onSearchChange={setSearch}
      results={people && [...nobody, ...people.map((user) => ({ value: user.id, label: user.name }))]}
      hasMore={canSeePeople && (employees.data?.total ?? 0) > RESULTS}
      error={canSeePeople ? employees.error : team.error}
    />
  );
}
