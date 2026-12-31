// Route /my-tasks: the task views, limited to the signed-in person.

import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page";
import { TasksView } from "@/features/tasks/tasks-view";

export const metadata: Metadata = { title: "My Tasks" };

export default function Page() {
  return (
    <>
      <PageHeader title="My Tasks" description="Work you are assigned to, help with or review." />
      <TasksView mine />
    </>
  );
}
