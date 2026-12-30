"use client";

import { useState } from "react";

import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAddComment } from "@/hooks/use-tasks";
import { formatDateTime, formatRelativeTime } from "@/lib/dates";
import type { TaskDetail } from "@/types/task";

export function TaskComments({ task }: { task: TaskDetail }) {
  const [body, setBody] = useState("");
  const addComment = useAddComment(task.id);

  return (
    <div className="space-y-5">
      {task.comments.length > 0 ? (
        <ol className="space-y-4">
          {task.comments.map((comment) => (
            <li key={comment.id} className="flex gap-2.5 text-sm">
              <UserAvatar user={comment.author} />
              <div className="min-w-0">
                <p>
                  <span className="font-medium">{comment.author.name}</span>{" "}
                  <time className="text-xs text-muted-foreground" dateTime={comment.createdAt} title={formatDateTime(comment.createdAt)}>
                    {formatRelativeTime(comment.createdAt)}
                  </time>
                </p>
                <p className="mt-0.5 max-w-prose leading-relaxed break-words whitespace-pre-line">{comment.body}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">No comments yet.</p>
      )}
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (body.trim()) addComment.mutate(body.trim(), { onSuccess: () => setBody("") });
        }}
      >
        <Textarea aria-label="Comment" placeholder="Write a comment" value={body} maxLength={2000} rows={3} onChange={(event) => setBody(event.target.value)} />
        <Button type="submit" disabled={!body.trim() || addComment.isPending}>Comment</Button>
      </form>
    </div>
  );
}
