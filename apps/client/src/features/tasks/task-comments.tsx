// Comments of a task: read, write, edit and delete.

"use client";

import type { Comment, TaskDetails } from "@workly/shared";
import { MessageSquare, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Panel } from "@/components/shared/page";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { useProjectMembers } from "@/hooks/use-projects";
import { useAddComment, useComments, useDeleteComment, useUpdateComment } from "@/hooks/use-tasks";
import { formatDateTime, formatRelativeTime } from "@/lib/dates";
import { splitMentions } from "@/lib/mentions";
import { useCurrentUser } from "@/providers/session-provider";
import type { UserSummary } from "@/types/user";

import { CommentForm } from "./comment-form";

function CommentText({ comment }: { comment: Comment }) {
  const { id: ownId } = useCurrentUser();
  return (
    <p className="mt-1 leading-relaxed break-words whitespace-pre-line">
      {splitMentions(comment.body, comment.mentions).map(({ text, mention }, index) =>
        mention ? (
          <span key={index} data-mention={mention.id} className={mention.id === ownId ? "rounded bg-primary/15 px-1 font-medium text-primary" : "font-medium text-primary"}>{text}</span>
        ) : (
          text
        ),
      )}
    </p>
  );
}

function CommentItem({ taskId, comment, team }: { taskId: string; comment: Comment; team: UserSummary[] }) {
  const update = useUpdateComment(taskId, comment.id);
  const remove = useDeleteComment(taskId);
  const [mode, setMode] = useState<"edit" | "delete">();
  const close = () => setMode(undefined);
  const { author, createdAt, updatedAt } = comment;

  return (
    <li className="flex gap-2.5 px-4 py-3 text-sm">
      <UserAvatar user={author} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 pt-0.5">
            <span className="font-medium">{author.name}</span>{" "}
            <span className="text-xs text-muted-foreground">
              <time dateTime={createdAt} title={formatDateTime(createdAt)}>{formatRelativeTime(createdAt)}</time>
              {updatedAt !== createdAt && <span title={`Edited ${formatDateTime(updatedAt)}`}> · edited</span>}
            </span>
          </p>
          {mode !== "edit" && (
            <div className="flex shrink-0">
              {comment.canEdit && <Button variant="ghost" size="icon-xs" aria-label="Edit comment" onClick={() => setMode("edit")}><Pencil /></Button>}
              {comment.canDelete && <Button variant="ghost" size="icon-xs" aria-label="Delete comment" onClick={() => setMode("delete")}><Trash2 /></Button>}
            </div>
          )}
        </div>
        {mode === "edit" ? (
          <div className="mt-1.5">
            <CommentForm label="Edit comment" submitLabel="Save" initial={comment} team={team} isPending={update.isPending} onSubmit={(values) => update.mutate(values, { onSuccess: close })} onCancel={close} />
          </div>
        ) : (
          <CommentText comment={comment} />
        )}
      </div>
      {mode === "delete" && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && close()}
          title="Delete this comment?"
          description="The text is removed for good. The activity shows that a comment was deleted."
          confirmLabel="Delete"
          isPending={remove.isPending}
          onConfirm={() => remove.mutate(comment.id, { onSuccess: close })}
        />
      )}
    </li>
  );
}

export function TaskComments({ task }: { task: TaskDetails }) {
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useComments(task.id, page);
  const add = useAddComment(task.id);
  const canComment = task.access.actions.includes("COMMENT");
  const { data: members = [] } = useProjectMembers(task.project.id, canComment);
  const team = members.filter((member) => member.isActive).map((member) => member.user);

  // Deleting the last comment of the last page leaves that page empty.
  const lastPage = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : page;
  if (page > lastPage) setPage(lastPage);

  return (
    <Panel title="Comments" description={data && data.total > 0 ? `${data.total} in total, newest first` : undefined} className="overflow-visible">
      {canComment && (
        <div className="px-4 pb-4">
          <CommentForm
            label="New comment"
            submitLabel="Comment"
            team={team}
            isPending={add.isPending}
            onSubmit={(values, reset) =>
              add.mutate(values, {
                onSuccess: () => {
                  reset();
                  setPage(1);
                },
              })
            }
          />
        </div>
      )}
      <div className="border-t">
        {!data ? (
          error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows rows={3} />
        ) : data.total === 0 ? (
          <EmptyState icon={MessageSquare} title="No comments yet" description={canComment ? "Ask a question or leave an update for the team." : undefined} />
        ) : (
          <>
            <ul className="divide-y">{data.items.map((comment) => <CommentItem key={comment.id} taskId={task.id} comment={comment} team={team} />)}</ul>
            {data.total > data.pageSize && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={setPage} />}
          </>
        )}
      </div>
    </Panel>
  );
}
