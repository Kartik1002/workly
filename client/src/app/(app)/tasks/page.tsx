// Route /tasks: every task the person can see.

import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page";
import { TasksView } from "@/features/tasks/tasks-view";

export const metadata: Metadata = { title: "All Tasks" };

export default function Page() {
  return (
    <>
      <PageHeader title="All Tasks" description="Every task in the projects you can see." />
      <TasksView />
    </>
  );
}
