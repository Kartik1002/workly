// Files of a task: upload, download and remove.

"use client";

import { type Attachment, ATTACHMENT_ACCEPT, ATTACHMENT_MAX_BYTES, attachmentExtension, MAX_ATTACHMENTS, type TaskDetails } from "@workly/shared";
import { Download, File, FileImage, FileText, Loader2, Paperclip, Trash2, Upload } from "lucide-react";
import { type ChangeEvent, useRef, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Panel } from "@/components/shared/page";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { useAttachments, useDeleteAttachment, useDownloadAttachment, useUploadAttachment } from "@/hooks/use-tasks";
import { formatDateTime } from "@/lib/dates";
import { checkFile, formatFileSize } from "@/lib/files";
import { ApiClientError } from "@/services/api-client";

function FileIcon({ mimeType }: { mimeType: string }) {
  const Icon = mimeType.startsWith("image/") ? FileImage : mimeType.startsWith("text/") || mimeType === "application/pdf" ? FileText : File;
  return <Icon aria-hidden className="size-4" />;
}

function AttachmentRow({ taskId, file }: { taskId: string; file: Attachment }) {
  const download = useDownloadAttachment(taskId);
  const remove = useDeleteAttachment(taskId);
  const [isDeleting, setIsDeleting] = useState(false);
  const { fileName, mimeType, sizeBytes, uploadedBy, createdAt } = file;

  return (
    <li className="flex items-center gap-3 px-4 py-2.5 text-sm">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><FileIcon mimeType={mimeType} /></span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium" title={fileName}>{fileName}</p>
        <p className="text-xs text-muted-foreground">
          <span title={mimeType}>{attachmentExtension(fileName)?.toUpperCase() ?? "File"}</span> · {formatFileSize(sizeBytes)} · {uploadedBy.name} ·{" "}
          <time dateTime={createdAt}>{formatDateTime(createdAt)}</time>
        </p>
      </div>
      <Button variant="ghost" size="icon-sm" aria-label={`Download ${fileName}`} disabled={download.isPending} onClick={() => download.mutate(file.id)}><Download /></Button>
      {file.canDelete && <Button variant="ghost" size="icon-sm" aria-label={`Delete ${fileName}`} onClick={() => setIsDeleting(true)}><Trash2 /></Button>}
      {isDeleting && (
        <ConfirmDialog
          open
          onOpenChange={setIsDeleting}
          title="Delete this file?"
          description={`“${fileName}” is removed for good. Attachments do not go to the trash.`}
          confirmLabel="Delete"
          isPending={remove.isPending}
          onConfirm={() => remove.mutate(file.id, { onSuccess: () => setIsDeleting(false) })}
        />
      )}
    </li>
  );
}

function reasonOf(error: unknown): string {
  if (error instanceof ApiClientError) return error.details?.[0]?.message ?? error.message;
  return "The upload was interrupted. Check your connection and try again";
}

export function TaskAttachments({ task }: { task: TaskDetails }) {
  const { data: files, error, refetch } = useAttachments(task.id);
  const upload = useUploadAttachment(task.id);
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<string>();
  const [refused, setRefused] = useState<{ name: string; reason: string }[]>([]);
  const canAttach = task.access.actions.includes("ATTACH") && (files?.length ?? 0) < MAX_ATTACHMENTS;

  const onFilesChosen = async (event: ChangeEvent<HTMLInputElement>) => {
    const field = event.target;
    const chosen = [...(field.files ?? [])];
    // Choosing the same file again must also count as a change.
    field.value = "";
    const problems: { name: string; reason: string }[] = [];
    setRefused([]);
    // One at a time, so that one refused file does not stop the others.
    for (const file of chosen) {
      const problem = checkFile(file);
      if (problem) {
        problems.push({ name: file.name, reason: problem });
        continue;
      }
      setUploading(file.name);
      try {
        await upload.mutateAsync(file);
      } catch (failure) {
        problems.push({ name: file.name, reason: reasonOf(failure) });
      }
    }
    setUploading(undefined);
    setRefused(problems);
  };

  return (
    <Panel
      title="Attachments"
      description={canAttach ? `Pictures, PDF, Office, text and ZIP files up to ${formatFileSize(ATTACHMENT_MAX_BYTES)}` : undefined}
      action={
        canAttach && (
          <>
            <input ref={input} type="file" multiple accept={ATTACHMENT_ACCEPT} aria-label="Files to upload" className="hidden" onChange={(event) => void onFilesChosen(event)} />
            <Button variant="outline" size="sm" disabled={uploading !== undefined} onClick={() => input.current?.click()}><Upload aria-hidden />Upload</Button>
          </>
        )
      }
    >
      {uploading !== undefined && (
        <p role="status" className="flex items-center gap-2 border-t px-4 py-2.5 text-sm text-muted-foreground"><Loader2 aria-hidden className="size-4 shrink-0 animate-spin" /><span className="truncate">Uploading {uploading}…</span></p>
      )}
      {refused.length > 0 && (
        <ul role="alert" className="space-y-1 border-t bg-destructive/10 px-4 py-2.5 text-sm text-danger">
          {refused.map(({ name, reason }) => <li key={name} className="break-words"><span className="font-medium">{name}</span> was not uploaded: {reason}.</li>)}
        </ul>
      )}
      <div className="border-t">
        {!files ? (
          error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows rows={2} />
        ) : files.length === 0 ? (
          <EmptyState icon={Paperclip} title="No attachments" />
        ) : (
          <ul className="divide-y">{files.map((file) => <AttachmentRow key={file.id} taskId={task.id} file={file} />)}</ul>
        )}
      </div>
    </Panel>
  );
}
