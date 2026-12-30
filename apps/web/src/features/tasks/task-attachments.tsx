"use client";

import { FileText, Paperclip, X } from "lucide-react";
import { useRef } from "react";

import { Panel } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { useAddAttachment, useRemoveAttachment } from "@/hooks/use-tasks";
import { formatRelativeTime } from "@/lib/dates";
import type { TaskDetail } from "@/types/task";

function formatFileSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

export function TaskAttachments({ task }: { task: TaskDetail }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const addAttachment = useAddAttachment(task.id);
  const removeAttachment = useRemoveAttachment(task.id);

  return (
    <Panel
      title="Attachments"
      description="Prototype: file names are listed, but files are not uploaded."
      action={
        <Button variant="outline" size="sm" disabled={addAttachment.isPending} onClick={() => inputRef.current?.click()}>
          <Paperclip aria-hidden />
          Attach file
        </Button>
      }
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        aria-label="Attach file"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) addAttachment.mutate(file);
          // Lets the same file be chosen again.
          event.target.value = "";
        }}
      />
      {task.attachments.length === 0 ? (
        <p className="px-4 pb-4 text-sm text-muted-foreground">No files attached.</p>
      ) : (
        <ul className="grid gap-2 px-4 pb-4 sm:grid-cols-2">
          {task.attachments.map((attachment) => (
            <li key={attachment.id} className="flex items-center gap-2.5 rounded-lg border p-2.5 text-sm">
              <FileText aria-hidden className="size-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium" title={attachment.fileName}>{attachment.fileName}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {formatFileSize(attachment.sizeBytes)} · {attachment.uploadedBy.name}, {formatRelativeTime(attachment.createdAt)}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={`Remove ${attachment.fileName}`}
                disabled={removeAttachment.isPending}
                onClick={() => removeAttachment.mutate(attachment.id)}
              >
                <X aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
