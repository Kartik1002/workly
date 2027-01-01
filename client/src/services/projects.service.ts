// API requests for projects and everything planned inside them.

import {
  type AddProjectMemberInput,
  type CreateFeatureInput,
  type CreateMilestoneInput,
  type CreateProjectInput,
  deadlineChangePageSchema,
  featureSchema,
  milestoneSchema,
  projectActivityPageSchema,
  projectDeadlineSchema,
  projectDetailsSchema,
  projectMemberSchema,
  projectPageSchema,
  type UpdateFeatureInput,
  type UpdateMilestoneInput,
  type UpdateProjectInput,
  type UpdateProjectMemberInput,
} from "@workly/shared";
import { z } from "zod";

import type { ProjectFilters } from "@/types/project";

import { apiRequest, toQueryString } from "./api-client";

interface PageFilters {
  page?: number;
  pageSize?: number;
}

const toParams = ({ archived, ...filters }: ProjectFilters) => ({ ...filters, archived: archived ? "true" : undefined });

export function listProjects(filters: ProjectFilters = {}) {
  return apiRequest(`/projects${toQueryString(toParams(filters))}`, projectPageSchema);
}

export const projectExportPath = (filters: ProjectFilters) => `/projects/export${toQueryString(toParams(filters))}` as const;

export function getProject(id: string) {
  return apiRequest(`/projects/${id}`, projectDetailsSchema);
}

export function createProject(input: CreateProjectInput) {
  return apiRequest("/projects", projectDetailsSchema, { method: "POST", body: input });
}

export function updateProject(id: string, input: UpdateProjectInput) {
  return apiRequest(`/projects/${id}`, projectDetailsSchema, { method: "PATCH", body: input });
}

export function listProjectDeadlines(id: string) {
  return apiRequest(`/projects/${id}/deadlines`, z.array(projectDeadlineSchema));
}

export function listDeadlineChanges(id: string, filters: PageFilters) {
  return apiRequest(`/projects/${id}/deadline-changes${toQueryString({ ...filters })}`, deadlineChangePageSchema);
}

export function listProjectActivity(id: string, filters: PageFilters) {
  return apiRequest(`/projects/${id}/activity${toQueryString({ ...filters })}`, projectActivityPageSchema);
}

const teamSchema = z.array(projectMemberSchema);

export function listProjectMembers(id: string) {
  return apiRequest(`/projects/${id}/members`, teamSchema);
}

export function addProjectMember(id: string, input: AddProjectMemberInput) {
  return apiRequest(`/projects/${id}/members`, teamSchema, { method: "POST", body: input });
}

export function updateProjectMember(id: string, userId: string, input: UpdateProjectMemberInput) {
  return apiRequest(`/projects/${id}/members/${userId}`, teamSchema, { method: "PATCH", body: input });
}

export function removeProjectMember(id: string, userId: string) {
  return apiRequest(`/projects/${id}/members/${userId}`, z.null(), { method: "DELETE" });
}

export function listMilestones(id: string) {
  return apiRequest(`/projects/${id}/milestones`, z.array(milestoneSchema));
}

export function createMilestone(id: string, input: CreateMilestoneInput) {
  return apiRequest(`/projects/${id}/milestones`, milestoneSchema, { method: "POST", body: input });
}

export function updateMilestone(id: string, milestoneId: string, input: UpdateMilestoneInput) {
  return apiRequest(`/projects/${id}/milestones/${milestoneId}`, milestoneSchema, { method: "PATCH", body: input });
}

export function deleteMilestone(id: string, milestoneId: string) {
  return apiRequest(`/projects/${id}/milestones/${milestoneId}`, z.null(), { method: "DELETE" });
}

export function listFeatures(id: string) {
  return apiRequest(`/projects/${id}/features`, z.array(featureSchema));
}

export function createFeature(id: string, input: CreateFeatureInput) {
  return apiRequest(`/projects/${id}/features`, featureSchema, { method: "POST", body: input });
}

export function updateFeature(id: string, featureId: string, input: UpdateFeatureInput) {
  return apiRequest(`/projects/${id}/features/${featureId}`, featureSchema, { method: "PATCH", body: input });
}

export function deleteFeature(id: string, featureId: string) {
  return apiRequest(`/projects/${id}/features/${featureId}`, z.null(), { method: "DELETE" });
}
