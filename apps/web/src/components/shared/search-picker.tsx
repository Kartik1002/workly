"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useEmployees } from "@/hooks/use-employees";
import { useProjectTasks } from "@/hooks/use-projects";
import type { Option } from "@/lib/task-meta";
import { cn } from "@/lib/utils";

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
}

/** Like MultiSelect, for lists that are too long to load at once: the API does the searching. */
function SearchPicker({ id, label, placeholder, selected, onChange, search, onSearchChange, results, hasMore, error }: SearchPickerProps) {
  const chosen = new Set(selected.map((option) => option.value));
  // Chosen options stay visible on top, so they can be removed without searching for them.
  const shown = search ? (results ?? []) : [...selected, ...(results ?? []).filter((option) => !chosen.has(option.value))];
  const names = selected.map((option) => option.label).join(", ");

  return (
    <Popover onOpenChange={(open) => !open && onSearchChange("")}>
      <PopoverTrigger
        render={
          <Button id={id} type="button" variant="outline" aria-label={`${label}: ${names || "none selected"}`} className="w-full justify-between bg-card font-normal" />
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
                  onSelect={() => onChange(isSelected ? selected.filter((item) => item.value !== option.value) : [...selected, option])}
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

export function ProjectTaskPicker({ projectId, ...props }: PickerProps & { projectId: string }) {
  const [search, setSearch] = useState("");
  const { data, error } = useProjectTasks(projectId, { search: useDebouncedValue(search.trim()), pageSize: RESULTS });
  return (
    <SearchPicker
      {...props}
      label="Tasks"
      placeholder="Choose tasks"
      search={search}
      onSearchChange={setSearch}
      results={data?.items.map((task) => ({ value: task.id, label: `${task.key} ${task.title}` }))}
      hasMore={(data?.total ?? 0) > RESULTS}
      error={error}
    />
  );
}
