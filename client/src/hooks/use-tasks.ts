// TanStack Query hooks for tasks, subtasks, comments, files and the trash.

import type { CreateSubtaskInput, CreateTaskInput, PurgeTaskInput, TaskBoard, UpdateSubtaskInput, UpdateTaskInput } from "@workly/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { moveCard } from "@/lib/board";
import * as tasks from "@/services/tasks.service";
import type { TaskFilters, TaskListFilters, TaskStatus } from "@/types/task";

import { useAppMutation } from "./use-app-mutation";

const BOARD_KEY = ["tasks", "board"];
const FEED_PAGE_SIZE = 10;

export function useTasks(filters: TaskListFilters = {}, enabled = true) {
  return useQuery({
    queryKey: ["tasks", "list", filters],
    queryFn: () => tasks.listTasks(filters),
    // Keeps the current rows on screen while the next page or filter loads.
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useTaskBoard(filters: TaskFilters, limit: number) {
  return useQuery({
    queryKey: [...BOARD_KEY, filters, limit],
    queryFn: () => tasks.getTaskBoard(filters, limit),
    placeholderData: keepPreviousData,
  });
}

export function useTask(id: string) {
  return useQuery({ queryKey: ["tasks", "detail", id], queryFn: () => tasks.getTask(id), retry: false });
}

export function useTaskActivity(id: string, page: number) {
  return useQuery({
    queryKey: ["tasks", "activity", id, page],
    queryFn: () => tasks.listTaskActivity(id, page, FEED_PAGE_SIZE),
    placeholderData: keepPreviousData,
  });
}

export function useCreateTask() {
  return useAppMutation({ mutationFn: (input: CreateTaskInput) => tasks.createTask(input), successMessage: "Task created" });
}

export function useUpdateTask(id: string, successMessage?: string) {
  return useAppMutation({ mutationFn: (input: UpdateTaskInput) => tasks.updateTask(id, input), successMessage });
}

/** Moves a card at once, and puts it back if the API refuses. */
export function useMoveTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) => tasks.updateTask(id, { status }),
    onMutate: async ({ id, status }) => {
      // A refetch already in progress would overwrite the move with old data.
      await queryClient.cancelQueries({ queryKey: BOARD_KEY });
      const previous = queryClient.getQueriesData<TaskBoard>({ queryKey: BOARD_KEY });
      queryClient.setQueriesData<TaskBoard>({ queryKey: BOARD_KEY }, (board) => board && moveCard(board, id, status));
      return { previous };
    },
    onError: (error, _input, context) => {
      for (const [key, data] of context?.previous ?? []) queryClient.setQueryData(key, data);
      toast.error(error.message);
    },
    onSettled: () => queryClient.invalidateQueries(),
  });
}

export function useDeleteTask() {
  return useAppMutation({ mutationFn: (id: string) => tasks.deleteTask(id), successMessage: "Task moved to trash" });
}

export function useCreateSubtask(taskId: string) {
  return useAppMutation({ mutationFn: (input: CreateSubtaskInput) => tasks.createSubtask(taskId, input) });
}

export function useUpdateSubtask(taskId: string, subtaskId: string) {
  return useAppMutation({ mutationFn: (input: UpdateSubtaskInput) => tasks.updateSubtask(taskId, subtaskId, input) });
}

export function useDeleteSubtask(taskId: string) {
  return useAppMutation({ mutationFn: (subtaskId: string) => tasks.deleteSubtask(taskId, subtaskId), successMessage: "Subtask deleted" });
}

export function useAddBlocker(taskId: string) {
  return useAppMutation({ mutationFn: (blockerId: string) => tasks.addBlocker(taskId, blockerId) });
}

export function useRemoveBlocker(taskId: string) {
  return useAppMutation({ mutationFn: (blockerId: string) => tasks.removeBlocker(taskId, blockerId) });
}

export function useDeletedTasks(page: number, pageSize: number) {
  return useQuery({
    queryKey: ["tasks", "trash", page, pageSize],
    queryFn: () => tasks.listDeletedTasks(page, pageSize),
    placeholderData: keepPreviousData,
  });
}

export function useRestoreTask() {
  return useAppMutation({ mutationFn: (id: string) => tasks.restoreTask(id), successMessage: "Task restored" });
}

export function usePurgeTask(id: string) {
  return useAppMutation({ mutationFn: (input: PurgeTaskInput) => tasks.purgeTask(id, input), successMessage: "Task permanently deleted" });
}

export function useComments(taskId: string, page: number) {
  return useQuery({
    queryKey: ["tasks", "comments", taskId, page],
    queryFn: () => tasks.listComments(taskId, page, FEED_PAGE_SIZE),
    placeholderData: keepPreviousData,
  });
}

export function useAddComment(taskId: string) {
  return useAppMutation({ mutationFn: (input: tasks.CommentValues) => tasks.addComment(taskId, input) });
}

export function useUpdateComment(taskId: string, commentId: string) {
  return useAppMutation({ mutationFn: (input: tasks.CommentValues) => tasks.updateComment(taskId, commentId, input) });
}

export function useDeleteComment(taskId: string) {
  return useAppMutation({ mutationFn: (commentId: string) => tasks.deleteComment(taskId, commentId), successMessage: "Comment deleted" });
}

export function useAttachments(taskId: string) {
  return useQuery({ queryKey: ["tasks", "attachments", taskId], queryFn: () => tasks.listAttachments(taskId) });
}

/** Without a toast for errors: the panel lists each refused file with its reason. */
export function useUploadAttachment(taskId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => tasks.uploadAttachment(taskId, file),
    onSettled: () => queryClient.invalidateQueries(),
  });
}

export function useDownloadAttachment(taskId: string) {
  return useMutation({
    mutationFn: (attachmentId: string) => tasks.getAttachmentLink(taskId, attachmentId),
    // The storage answers with "save this file", so the page stays open.
    onSuccess: ({ url }) => window.location.assign(url),
    onError: (error) => toast.error(error.message),
  });
}

export function useDeleteAttachment(taskId: string) {
  return useAppMutation({ mutationFn: (attachmentId: string) => tasks.deleteAttachment(taskId, attachmentId), successMessage: "Attachment deleted" });
}
