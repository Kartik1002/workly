import { useQuery } from "@tanstack/react-query";

import { getCurrentUser, switchDemoUser, updateProfile } from "@/services/session.service";

import { useAppMutation } from "./use-app-mutation";

export function useCurrentUser() {
  return useQuery({ queryKey: ["session"], queryFn: getCurrentUser });
}

/** Hides controls the user may not use. The API must still enforce every permission itself. */
export function useCanManage(): boolean {
  const { data: user } = useCurrentUser();
  return user !== undefined && user.role !== "EMPLOYEE";
}

export function useSwitchDemoUser() {
  return useAppMutation({ mutationFn: switchDemoUser });
}

export function useUpdateProfile() {
  return useAppMutation({ mutationFn: updateProfile, successMessage: "Profile updated" });
}
