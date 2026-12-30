"use client";

import { Plus } from "lucide-react";
import { useState } from "react";

import { Panel } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useAddSubtask, useSetSubtaskCompleted } from "@/hooks/use-tasks";
import { cn } from "@/lib/utils";
import type { TaskDetail } from "@/types/task";

export function TaskSubtasks({ task }: { task: TaskDetail }) {
  const [title, setTitle] = useState("");
  const addSubtask = useAddSubtask(task.id);
  const setCompleted = useSetSubtaskCompleted(task.id);

  return (
    <Panel
      title="Subtasks"
      description={task.subtaskCount > 0 ? `${task.completedSubtaskCount} of ${task.subtaskCount} completed` : "Split this task into smaller steps."}
    >
      <ul className="px-4">
        {task.subtasks.map((subtask) => (
          <li key={subtask.id}>
            <label className="flex cursor-pointer items-center gap-2.5 py-1.5 text-sm">
              <Checkbox
                checked={subtask.isCompleted}
                onCheckedChange={(isCompleted) => setCompleted.mutate({ subtaskId: subtask.id, isCompleted })}
              />
              <span className={cn(subtask.isCompleted && "text-muted-foreground line-through")}>{subtask.title}</span>
            </label>
          </li>
        ))}
      </ul>
      <form
        className="flex gap-2 p-4 pt-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (title.trim()) addSubtask.mutate(title.trim(), { onSuccess: () => setTitle("") });
        }}
      >
        <Input aria-label="New subtask" placeholder="Add a subtask" value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)} />
        <Button type="submit" variant="outline" disabled={!title.trim() || addSubtask.isPending}>
          <Plus aria-hidden />
          Add
        </Button>
      </form>
    </Panel>
  );
}
