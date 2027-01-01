// Deletes a task for good, after typing DELETE. The API requires the word as well.

"use client";

import { type DeletedTask, PURGE_CONFIRMATION } from "@workly/shared";
import { useState } from "react";

import { FormField } from "@/components/shared/fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { usePurgeTask } from "@/hooks/use-tasks";

export function PurgeTaskDialog({ task, onClose }: { task: Pick<DeletedTask, "id" | "key" | "title">; onClose: () => void }) {
  const purgeTask = usePurgeTask(task.id);
  const [text, setText] = useState("");

  return (
    <Dialog open onOpenChange={(open) => !open && !purgeTask.isPending && onClose()}>
      <DialogContent>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (text === PURGE_CONFIRMATION) purgeTask.mutate({ confirmation: text }, { onSuccess: onClose });
          }}
        >
          <DialogHeader>
            <DialogTitle>Permanently delete {task.key}?</DialogTitle>
            <DialogDescription>
              “{task.title}” is removed with its subtasks, comments, files and history. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <FormField label={`Type ${PURGE_CONFIRMATION} to confirm`} hint="In capital letters">
            {(field) => <Input {...field} autoFocus autoComplete="off" spellCheck={false} value={text} onChange={(event) => setText(event.target.value)} />}
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={purgeTask.isPending} onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="destructive" disabled={text !== PURGE_CONFIRMATION || purgeTask.isPending}>
              {purgeTask.isPending ? "Deleting…" : "Delete permanently"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
