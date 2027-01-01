// "New task" in the top bar. Becomes "Report a bug" for people who may only do that.

"use client";

import type { ProjectDetails } from "@workly/shared";
import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { Option } from "@/lib/task-meta";
import { useCurrentUser } from "@/providers/session-provider";

import { TaskDialog } from "./task-dialog";

export function NewTaskButton() {
  const { permissions } = useCurrentUser();
  const queryClient = useQueryClient();
  const [section, id] = usePathname().split("/").filter(Boolean);
  const [dialog, setDialog] = useState<{ project?: Option }>();
  const canCreate = permissions.includes("task:create");

  if (!canCreate && !permissions.includes("bug:report")) return null;

  const open = () => {
    // On a project's page, the new task most likely belongs to that project.
    const project = section === "projects" && queryClient.getQueryData<ProjectDetails>(["projects", "detail", id]);
    setDialog(project && !project.isArchived ? { project: { value: project.id, label: project.name } } : {});
  };
  const label = canCreate ? "New task" : "Report a bug";

  return (
    <>
      <Button onClick={open} aria-label={label}>
        <Plus aria-hidden />
        <span className="hidden sm:inline">{label}</span>
      </Button>
      {dialog && <TaskDialog project={dialog.project} onClose={() => setDialog(undefined)} />}
    </>
  );
}
