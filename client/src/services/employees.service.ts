// API requests for people, pictures, skills, departments, roles and allocations.

import {
  type Allocation,
  allocationPageSchema,
  createdInvitationSchema,
  type CreateInvitationInput,
  type CreateUserInput,
  type DepartmentInput,
  invitationSchema,
  namedItemSchema,
  roleSchema,
  type SkillInput,
  skillSchema,
  type UpdateUserInput,
  userDetailsSchema,
  userPageSchema,
  userWorkSchema,
} from "@workly/shared";
import { z } from "zod";

import type { Paginated } from "@/types/common";
import type { AllocationFilters, EmployeeFilters } from "@/types/user";

import { apiRequest, toQueryString } from "./api-client";

const toParams = ({ skillIds = [], ...filters }: EmployeeFilters) => ({ ...filters, skillIds: skillIds.join(",") });

export function listEmployees(filters: EmployeeFilters) {
  return apiRequest(`/users${toQueryString(toParams(filters))}`, userPageSchema);
}

export const employeeExportPath = (filters: EmployeeFilters) => `/users/export${toQueryString(toParams(filters))}` as const;

export function getEmployee(id: string) {
  return apiRequest(`/users/${id}`, userDetailsSchema);
}

export function createEmployee(input: CreateUserInput) {
  return apiRequest("/users", userDetailsSchema, { method: "POST", body: input });
}

export function updateEmployee(id: string, input: UpdateUserInput) {
  return apiRequest(`/users/${id}`, userDetailsSchema, { method: "PATCH", body: input });
}

export function saveAvatar(id: string, picture: Blob) {
  return apiRequest(`/users/${id}/avatar`, z.null(), { method: "PUT", body: picture });
}

export function deleteAvatar(id: string) {
  return apiRequest(`/users/${id}/avatar`, z.null(), { method: "DELETE" });
}

export function getEmployeeWork(id: string) {
  return apiRequest(`/users/${id}/work`, userWorkSchema);
}

/** One person's projects, or everyone's when `userId` is left out. */
export function listAllocations({ userId, ...filters }: AllocationFilters): Promise<Paginated<Allocation>> {
  const path = userId ? (`/users/${userId}/allocations` as const) : "/allocations";
  return apiRequest(`${path}${toQueryString(filters)}`, allocationPageSchema);
}

export function listSkills() {
  return apiRequest("/skills", z.array(skillSchema));
}

export function createSkill(input: SkillInput) {
  return apiRequest("/skills", skillSchema, { method: "POST", body: input });
}

export function renameSkill(id: string, input: SkillInput) {
  return apiRequest(`/skills/${id}`, skillSchema, { method: "PATCH", body: input });
}

export function deleteSkill(id: string) {
  return apiRequest(`/skills/${id}`, z.null(), { method: "DELETE" });
}

export function listDepartments() {
  return apiRequest("/departments", z.array(namedItemSchema));
}

export function createDepartment(input: DepartmentInput) {
  return apiRequest("/departments", namedItemSchema, { method: "POST", body: input });
}

export function listRoles() {
  return apiRequest("/roles", z.array(roleSchema));
}

export function listInvitations() {
  return apiRequest("/invitations", z.array(invitationSchema));
}

export function createInvitation(input: CreateInvitationInput) {
  return apiRequest("/invitations", createdInvitationSchema, { method: "POST", body: input });
}

export function revokeInvitation(id: string) {
  return apiRequest(`/invitations/${id}`, z.null(), { method: "DELETE" });
}
