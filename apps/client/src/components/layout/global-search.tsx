// Search dialog in the top bar.

"use client";

import { FolderKanban, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { StatusDot } from "@/components/shared/badges";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Command, CommandDialog, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useEmployees } from "@/hooks/use-employees";
import { useProjects } from "@/hooks/use-projects";
import { useTasks } from "@/hooks/use-tasks";
import { TASK_STATUS_META } from "@/lib/task-meta";
import { usePermission } from "@/providers/session-provider";

const MAX_RESULTS = 5;

export function GlobalSearch() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query.trim());
  const taskSearch = useTasks({ search: debouncedQuery, pageSize: MAX_RESULTS }, debouncedQuery !== "");
  const canSeePeople = usePermission("user:read");
  const people = useEmployees({ search: debouncedQuery, status: "ACTIVE", pageSize: MAX_RESULTS }, canSeePeople && debouncedQuery !== "");
  const projectSearch = useProjects({ search: debouncedQuery, pageSize: MAX_RESULTS }, debouncedQuery !== "");
  const hasQuery = query.trim() !== "" && debouncedQuery !== "";
  const tasks = (hasQuery && taskSearch.data?.items) || [];
  const members = (hasQuery && canSeePeople && people.data?.items) || [];
  const projects = (hasQuery && projectSearch.data?.items) || [];
  const failed = taskSearch.error ?? people.error ?? projectSearch.error;
  const isSearching = taskSearch.isFetching || people.isFetching || projectSearch.isFetching;
  const isEmpty = hasQuery && !isSearching && !failed && tasks.length + projects.length + members.length === 0;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setIsOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const goTo = (href: string) => {
    setIsOpen(false);
    setQuery("");
    router.push(href);
  };

  return (
    <>
      <Button
        variant="outline"
        aria-label="Search"
        onClick={() => setIsOpen(true)}
        className="justify-start bg-card font-normal text-muted-foreground max-md:size-8 max-md:px-0 max-md:justify-center md:w-56"
      >
        <Search aria-hidden />
        <span className="hidden md:inline">Search</span>
        <kbd className="ml-auto hidden rounded border bg-muted px-1.5 font-sans text-[0.6875rem] md:inline">Ctrl K</kbd>
      </Button>

      <CommandDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title="Search"
        description="Find tasks, projects and people"
        className="sm:max-w-lg"
      >
        {/* The API does the matching, so the built-in filter is off. */}
        <Command shouldFilter={false}>
          <CommandInput placeholder="Search tasks, projects and people" value={query} onValueChange={setQuery} maxLength={100} />
          <CommandList className="max-h-96">
            {(!hasQuery || (isSearching && tasks.length + projects.length + members.length === 0)) && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {isSearching ? "Searching…" : "Type a name or a task key such as ATL-1."}
              </p>
            )}
            {isEmpty && <p className="py-8 text-center text-sm text-muted-foreground">Nothing matches “{debouncedQuery}”.</p>}
            {tasks.length > 0 && (
              <CommandGroup heading="Tasks">
                {tasks.map((task) => (
                  <CommandItem key={task.id} value={task.id} onSelect={() => goTo(`/tasks/${task.id}`)}>
                    <StatusDot color={TASK_STATUS_META[task.status].color} />
                    <span className="truncate">{task.title}</span>
                    <span className="ml-auto font-mono text-xs text-muted-foreground">{task.key}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {projects.length > 0 && (
              <CommandGroup heading="Projects">
                {projects.map((project) => (
                  <CommandItem key={project.id} value={project.id} onSelect={() => goTo(`/projects/${project.id}`)}>
                    <FolderKanban aria-hidden />
                    <span className="truncate">{project.name}</span>
                    <span className="ml-auto truncate text-xs text-muted-foreground">{project.client}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {hasQuery && failed && <p role="alert" className="px-3 py-2 text-sm text-muted-foreground">Some results could not be loaded.</p>}
            {members.length > 0 && (
              <CommandGroup heading="People">
                {members.map((member) => (
                  <CommandItem key={member.id} value={member.id} onSelect={() => goTo(`/team/${member.id}`)}>
                    <UserAvatar user={member} size="sm" />
                    <span className="truncate">{member.name}</span>
                    <span className="ml-auto truncate text-xs text-muted-foreground">{member.jobTitle}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
