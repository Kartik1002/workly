// TanStack Query hooks for people, skills, departments, roles, allocations and invitations.

import type { CreateInvitationInput, CreateUserInput, UpdateUserInput } from "@workly/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import * as employees from "@/services/employees.service";
import type { AllocationFilters, EmployeeFilters } from "@/types/user";

import { useAppMutation } from "./use-app-mutation";

export function useEmployees(filters: EmployeeFilters, enabled = true) {
  return useQuery({
    queryKey: ["employees", "list", filters],
    queryFn: () => employees.listEmployees(filters),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useEmployee(id: string, enabled = true) {
  return useQuery({ queryKey: ["employees", "detail", id], queryFn: () => employees.getEmployee(id), enabled });
}

export function useEmployeeWork(id: string) {
  return useQuery({ queryKey: ["employees", "work", id], queryFn: () => employees.getEmployeeWork(id) });
}

export function useAllocations(filters: AllocationFilters) {
  return useQuery({
    queryKey: ["allocations", filters],
    queryFn: () => employees.listAllocations(filters),
    placeholderData: keepPreviousData,
  });
}

export function useSkills() {
  return useQuery({ queryKey: ["skills"], queryFn: employees.listSkills });
}

export function useDepartments() {
  return useQuery({ queryKey: ["departments"], queryFn: employees.listDepartments });
}

export function useRoles() {
  return useQuery({ queryKey: ["roles"], queryFn: employees.listRoles });
}

export function useCreateEmployee() {
  return useAppMutation({
    mutationFn: (input: CreateUserInput) => employees.createEmployee(input),
    successMessage: "Employee added",
  });
}

export function useUpdateEmployee(id: string, successMessage = "Employee updated") {
  return useAppMutation({ mutationFn: (input: UpdateUserInput) => employees.updateEmployee(id, input), successMessage });
}

/** Saves a picture, or removes it when given null. */
export function useSaveAvatar(id: string) {
  return useAppMutation({
    mutationFn: async (picture: Blob | null) => {
      await (picture ? employees.saveAvatar(id, picture) : employees.deleteAvatar(id));
    },
    successMessage: "Picture updated",
  });
}

/** Creates a skill, or renames one when `id` is given. */
export function useSaveSkill(id?: string) {
  return useAppMutation({
    mutationFn: (name: string) => (id ? employees.renameSkill(id, { name }) : employees.createSkill({ name })),
    successMessage: id ? "Skill renamed" : "Skill added",
  });
}

export function useDeleteSkill() {
  return useAppMutation({ mutationFn: employees.deleteSkill, successMessage: "Skill deleted" });
}

export function useCreateDepartment() {
  return useAppMutation({
    mutationFn: (name: string) => employees.createDepartment({ name }),
    successMessage: "Department added",
  });
}

export function useInvitations() {
  return useQuery({ queryKey: ["invitations"], queryFn: employees.listInvitations });
}

export function useCreateInvitation() {
  return useAppMutation({ mutationFn: (input: CreateInvitationInput) => employees.createInvitation(input) });
}

export function useRevokeInvitation() {
  return useAppMutation({ mutationFn: employees.revokeInvitation, successMessage: "Invitation revoked" });
}
