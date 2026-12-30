import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { createProject, getProject, listProjects } from "@/services/projects.service";
import type { ProjectFilters } from "@/types/project";

import { useAppMutation } from "./use-app-mutation";

export function useProjects(filters: ProjectFilters = {}) {
  return useQuery({
    queryKey: ["projects", "list", filters],
    queryFn: () => listProjects(filters),
    placeholderData: keepPreviousData,
  });
}

export function useProject(id: string) {
  return useQuery({ queryKey: ["projects", "detail", id], queryFn: () => getProject(id), retry: false });
}

export function useCreateProject() {
  return useAppMutation({ mutationFn: createProject, successMessage: "Project created" });
}
