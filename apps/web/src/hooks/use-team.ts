import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { addTeamMember, listTeamMembers, updateTeamMember } from "@/services/team.service";
import type { MemberInput, TeamFilters } from "@/types/user";

import { useAppMutation } from "./use-app-mutation";

export function useTeamMembers(filters: TeamFilters = {}) {
  return useQuery({
    queryKey: ["team", filters],
    queryFn: () => listTeamMembers(filters),
    placeholderData: keepPreviousData,
  });
}

/** Adds a member, or updates one when `id` is given. */
export function useSaveTeamMember(id?: string) {
  return useAppMutation({
    mutationFn: (input: MemberInput) => (id ? updateTeamMember(id, input) : addTeamMember(input)),
    successMessage: id ? "Team member updated" : "Team member added",
  });
}
