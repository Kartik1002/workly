// Hooks for the company's settings.

import { useQuery } from "@tanstack/react-query";

import { getTrashPolicy, updateTrashPolicy } from "@/services/settings.service";

import { useAppMutation } from "./use-app-mutation";

export function useTrashPolicy() {
  return useQuery({ queryKey: ["settings", "trash"], queryFn: getTrashPolicy });
}

export function useUpdateTrashPolicy() {
  return useAppMutation({ mutationFn: updateTrashPolicy, successMessage: "Trash policy saved" });
}
