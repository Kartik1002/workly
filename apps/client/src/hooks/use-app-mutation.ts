// Base of every hook that changes data: message, error handling and refreshing the screen.

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

interface AppMutationOptions<Input, Output> {
  mutationFn: (input: Input) => Promise<Output>;
  successMessage?: string;
}

/**
 * Shared mutation behavior: report the result, then refresh every query. One task change affects
 * lists, dashboards, project progress and workload, so refreshing everything on screen is the
 * simplest way to keep them consistent. TanStack Query only refetches queries that are in use.
 */
export function useAppMutation<Input, Output>({ mutationFn, successMessage }: AppMutationOptions<Input, Output>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () => {
      if (successMessage) toast.success(successMessage);
    },
    onError: (error) => {
      toast.error(error.message);
    },
    onSettled: () => queryClient.invalidateQueries(),
  });
}
