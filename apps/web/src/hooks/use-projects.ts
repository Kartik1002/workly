import type {
  AddProjectMemberInput,
  CreateFeatureInput,
  CreateMilestoneInput,
  CreateProjectInput,
  UpdateFeatureInput,
  UpdateMilestoneInput,
  UpdateProjectInput,
  UpdateProjectMemberInput,
} from "@workly/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import * as projects from "@/services/projects.service";
import type { ProjectFilters, ProjectTaskFilters } from "@/types/project";

import { useAppMutation } from "./use-app-mutation";

const FEED_PAGE_SIZE = 10;

export function useProjects(filters: ProjectFilters = {}, enabled = true) {
  return useQuery({
    queryKey: ["projects", "list", filters],
    queryFn: () => projects.listProjects(filters),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useProject(id: string) {
  return useQuery({ queryKey: ["projects", "detail", id], queryFn: () => projects.getProject(id), retry: false });
}

export function useProjectTasks(id: string, filters: ProjectTaskFilters) {
  return useQuery({
    queryKey: ["projects", "tasks", id, filters],
    queryFn: () => projects.listProjectTasks(id, filters),
    placeholderData: keepPreviousData,
  });
}

export function useProjectDeadlines(id: string) {
  return useQuery({ queryKey: ["projects", "deadlines", id], queryFn: () => projects.listProjectDeadlines(id) });
}

export function useDeadlineChanges(id: string, page: number) {
  return useQuery({
    queryKey: ["projects", "deadline-changes", id, page],
    queryFn: () => projects.listDeadlineChanges(id, { page, pageSize: FEED_PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
}

export function useProjectActivity(id: string, page: number) {
  return useQuery({
    queryKey: ["projects", "activity", id, page],
    queryFn: () => projects.listProjectActivity(id, { page, pageSize: FEED_PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
}

export function useProjectMembers(id: string) {
  return useQuery({ queryKey: ["projects", "members", id], queryFn: () => projects.listProjectMembers(id) });
}

export function useMilestones(id: string) {
  return useQuery({ queryKey: ["projects", "milestones", id], queryFn: () => projects.listMilestones(id) });
}

export function useFeatures(id: string) {
  return useQuery({ queryKey: ["projects", "features", id], queryFn: () => projects.listFeatures(id) });
}

export function useCreateProject() {
  return useAppMutation({
    mutationFn: (input: CreateProjectInput) => projects.createProject(input),
    successMessage: "Project created",
  });
}

export function useUpdateProject(id: string, successMessage = "Project updated") {
  return useAppMutation({ mutationFn: (input: UpdateProjectInput) => projects.updateProject(id, input), successMessage });
}

export function useAddProjectMember(id: string) {
  return useAppMutation({
    mutationFn: (input: AddProjectMemberInput) => projects.addProjectMember(id, input),
    successMessage: "Team member added",
  });
}

export function useUpdateProjectMember(id: string, userId: string) {
  return useAppMutation({
    mutationFn: (input: UpdateProjectMemberInput) => projects.updateProjectMember(id, userId, input),
    successMessage: "Team member updated",
  });
}

export function useRemoveProjectMember(id: string) {
  return useAppMutation({
    mutationFn: (userId: string) => projects.removeProjectMember(id, userId),
    successMessage: "Team member removed",
  });
}

export function useCreateMilestone(id: string) {
  return useAppMutation({
    mutationFn: (input: CreateMilestoneInput) => projects.createMilestone(id, input),
    successMessage: "Milestone added",
  });
}

export function useUpdateMilestone(id: string, milestoneId: string) {
  return useAppMutation({
    mutationFn: (input: UpdateMilestoneInput) => projects.updateMilestone(id, milestoneId, input),
    successMessage: "Milestone updated",
  });
}

export function useDeleteMilestone(id: string) {
  return useAppMutation({
    mutationFn: (milestoneId: string) => projects.deleteMilestone(id, milestoneId),
    successMessage: "Milestone deleted",
  });
}

export function useCreateFeature(id: string) {
  return useAppMutation({
    mutationFn: (input: CreateFeatureInput) => projects.createFeature(id, input),
    successMessage: "Feature added",
  });
}

export function useUpdateFeature(id: string, featureId: string) {
  return useAppMutation({
    mutationFn: (input: UpdateFeatureInput) => projects.updateFeature(id, featureId, input),
    successMessage: "Feature updated",
  });
}

export function useDeleteFeature(id: string) {
  return useAppMutation({
    mutationFn: (featureId: string) => projects.deleteFeature(id, featureId),
    successMessage: "Feature deleted",
  });
}
