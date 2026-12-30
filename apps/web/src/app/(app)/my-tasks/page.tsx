import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page";
import { MyTasks } from "@/features/tasks/my-tasks";

export const metadata: Metadata = { title: "My Tasks" };

export default function Page() {
  return (
    <>
      <PageHeader title="My Tasks" description="Work assigned to you." />
      <MyTasks />
    </>
  );
}
