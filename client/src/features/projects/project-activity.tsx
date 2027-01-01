// Activity of one project.

"use client";

import { useState } from "react";

import { ActivityFeed } from "@/components/shared/activity-feed";
import { useProjectActivity } from "@/hooks/use-projects";

export function ProjectActivityPanel({ projectId }: { projectId: string }) {
  const [page, setPage] = useState(1);
  return <ActivityFeed title="Recent activity" showTask query={useProjectActivity(projectId, page)} onPageChange={setPage} />;
}
