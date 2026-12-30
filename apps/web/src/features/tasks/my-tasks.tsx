"use client";

import { TasksView } from "./tasks-view";

export function MyTasks() {
  return <TasksView assigneeId="me" />;
}
