import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import * as tasksService from "@/services/tasks.service";
import type { Paginated } from "@/types/common";
import type { Task, TaskFilters, TaskStatus, UpdateTaskInput } from "@/types/task";

import { useAppMutation } from "./use-app-mutation";

const TASK_LISTS_KEY = ["tasks", "list"];

export function useTasks(filters: TaskFilters = {}, { enabled = true } = {}) {
  return useQuery({
    queryKey: [...TASK_LISTS_KEY, filters],
    queryFn: () => tasksService.listTasks(filters),
    // Keeps the current rows on screen while the next page or filter loads.
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useTask(id: string) {
  return useQuery({ queryKey: ["tasks", "detail", id], queryFn: () => tasksService.getTask(id), retry: false });
}

export function useCreateTask() {
  return useAppMutation({ mutationFn: tasksService.createTask, successMessage: "Task created" });
}

export function useUpdateTask(id: string) {
  return useAppMutation({ mutationFn: (input: UpdateTaskInput) => tasksService.updateTask(id, input) });
}

/** Moves a card immediately and puts it back if the server rejects the change. */
export function useMoveTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) => tasksService.updateTask(id, { status }),
    onMutate: async ({ id, status }) => {
      // A refetch already in progress would overwrite the move with old data.
      await queryClient.cancelQueries({ queryKey: TASK_LISTS_KEY });
      const previous = queryClient.getQueriesData<Paginated<Task>>({ queryKey: TASK_LISTS_KEY });
      queryClient.setQueriesData<Paginated<Task>>({ queryKey: TASK_LISTS_KEY }, (list) =>
        list && { ...list, items: list.items.map((task) => (task.id === id ? { ...task, status } : task)) },
      );
      return { previous };
    },
    onError: (error, _input, context) => {
      for (const [key, data] of context?.previous ?? []) queryClient.setQueryData(key, data);
      toast.error(error.message);
    },
    onSettled: () => queryClient.invalidateQueries(),
  });
}

export function useAddSubtask(taskId: string) {
  return useAppMutation({ mutationFn: (title: string) => tasksService.addSubtask(taskId, title) });
}

export function useSetSubtaskCompleted(taskId: string) {
  return useAppMutation({
    mutationFn: ({ subtaskId, isCompleted }: { subtaskId: string; isCompleted: boolean }) =>
      tasksService.setSubtaskCompleted(taskId, subtaskId, isCompleted),
  });
}

export function useAddComment(taskId: string) {
  return useAppMutation({ mutationFn: (body: string) => tasksService.addComment(taskId, body) });
}

export function useAddAttachment(taskId: string) {
  return useAppMutation({ mutationFn: (file: File) => tasksService.addAttachment(taskId, file) });
}

export function useRemoveAttachment(taskId: string) {
  return useAppMutation({
    mutationFn: (attachmentId: string) => tasksService.removeAttachment(taskId, attachmentId),
    successMessage: "Attachment removed",
  });
}

export function useMoveTaskToTrash() {
  return useAppMutation({ mutationFn: tasksService.moveTaskToTrash, successMessage: "Task moved to trash" });
}

export function useDeletedTasks() {
  return useQuery({ queryKey: ["trash"], queryFn: tasksService.listDeletedTasks });
}

export function useRestoreTask() {
  return useAppMutation({ mutationFn: tasksService.restoreTask, successMessage: "Task restored" });
}

export function useDeleteTaskPermanently() {
  return useAppMutation({ mutationFn: tasksService.deleteTaskPermanently, successMessage: "Task permanently deleted" });
}
