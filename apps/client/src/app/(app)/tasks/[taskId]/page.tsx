// Route /tasks/:taskId: one task.

import type { Metadata } from "next";

import { TaskDetails } from "@/features/tasks/task-details";

export const metadata: Metadata = { title: "Task" };

export default function Page() {
  return <TaskDetails />;
}
