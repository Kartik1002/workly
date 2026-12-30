"use client";

import { LoadingRows } from "@/components/shared/states";
import { useCurrentUser } from "@/hooks/use-session";

import { TasksView } from "./tasks-view";

export function MyTasks() {
  const { data: user } = useCurrentUser();
  return user ? <TasksView key={user.id} assigneeId={user.id} /> : <LoadingRows rows={8} />;
}
