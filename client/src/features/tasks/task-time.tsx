// Time spent on a task, compared with the estimate, and the form for adding some.

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { formatEffort, MAX_ENTRY_MINUTES, type TaskDetails, type TimeEntry } from "@workly/shared";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormField } from "@/components/shared/fields";
import { Panel } from "@/components/shared/page";
import { Pagination } from "@/components/shared/pagination";
import { ProgressBar } from "@/components/shared/progress-bar";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TimeBalance } from "@/features/time/time-balance";
import { useDeleteTimeEntry, useLogTime, useTaskTime } from "@/hooks/use-time";
import { formatDate, today } from "@/lib/dates";
import { hoursToMinutes } from "@/lib/effort";

const PAGE_SIZE = 5;

const formSchema = z.object({
  hours: z.string().refine((hours) => {
    const minutes = hoursToMinutes(hours) ?? 0;
    return minutes >= 1 && minutes <= MAX_ENTRY_MINUTES;
  }, "Enter up to 24 hours, such as 1.5"),
  workedOn: z.iso.date("Enter a date").refine((day) => day <= today(), "The day cannot be in the future"),
  note: z.string().trim().max(500, "Use 500 characters or fewer"),
});

function TimeForm({ taskId }: { taskId: string }) {
  const logTime = useLogTime(taskId);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { hours: "", workedOn: today(), note: "" },
  });
  const onSubmit = handleSubmit(({ hours, workedOn, note }) =>
    logTime.mutate(
      { minutes: hoursToMinutes(hours) ?? 0, workedOn, ...(note && { note }) },
      // The day stays, because people often write down several things at once.
      { onSuccess: () => reset({ hours: "", workedOn, note: "" }) },
    ),
  );
  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="flex flex-wrap items-start gap-3 border-t p-4">
      <FormField label="Hours" error={errors.hours?.message} className="w-24">
        {(field) => <Input {...field} {...register("hours")} type="number" min={0} step="any" inputMode="decimal" placeholder="1.5" />}
      </FormField>
      <FormField label="Day" error={errors.workedOn?.message} className="w-40">
        {(field) => <Input {...field} {...register("workedOn")} type="date" max={today()} />}
      </FormField>
      <FormField label="Note (optional)" error={errors.note?.message} className="min-w-40 flex-1">
        {(field) => <Input {...field} {...register("note")} maxLength={500} />}
      </FormField>
      {/* Level with the fields, below the height of a label. */}
      <Button type="submit" variant="outline" className="mt-5" disabled={logTime.isPending}><Plus aria-hidden />Log time</Button>
    </form>
  );
}

function EntryRow({ taskId, entry }: { taskId: string; entry: TimeEntry }) {
  const remove = useDeleteTimeEntry(taskId);
  const [isDeleting, setIsDeleting] = useState(false);
  const { id, user, minutes, workedOn, note, canDelete } = entry;
  const time = formatEffort(minutes);
  return (
    <li className="flex items-center gap-3 px-4 py-2.5 text-sm">
      <UserAvatar user={user} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate">{user.name}<span className="text-muted-foreground"> · {formatDate(workedOn)}</span></p>
        {note && <p className="text-xs break-words text-muted-foreground">{note}</p>}
      </div>
      <span className="shrink-0 font-medium tabular-nums">{time}</span>
      {canDelete && <Button variant="ghost" size="icon-sm" aria-label={`Remove ${time} by ${user.name}`} onClick={() => setIsDeleting(true)}><Trash2 aria-hidden /></Button>}
      {isDeleting && (
        <ConfirmDialog
          open
          onOpenChange={setIsDeleting}
          title="Remove this time?"
          description={`${time} by ${user.name} on ${formatDate(workedOn)} no longer counts. The activity shows that it was removed.`}
          confirmLabel="Remove"
          isPending={remove.isPending}
          onConfirm={() => remove.mutate(id, { onSuccess: () => setIsDeleting(false) })}
        />
      )}
    </li>
  );
}

export function TaskTime({ task }: { task: TaskDetails }) {
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useTaskTime(task.id, page, PAGE_SIZE);
  const { loggedMinutes, estimateMinutes } = task;
  // Removing the last entry of the last page leaves that page empty.
  if (data && data.total > 0 && data.items.length === 0 && page > 1) setPage(page - 1);

  return (
    <Panel
      title="Time"
      description={loggedMinutes === 0 ? "Nothing logged yet" : `${formatEffort(loggedMinutes)} logged${estimateMinutes ? ` of ${formatEffort(estimateMinutes)} estimated` : ""}`}
      action={loggedMinutes > 0 && <p className="text-xs"><TimeBalance minutes={loggedMinutes} estimateMinutes={estimateMinutes} /></p>}
    >
      {estimateMinutes !== null && loggedMinutes > 0 && (
        <div className="px-4 pb-3"><ProgressBar value={Math.min(100, Math.round((loggedMinutes / estimateMinutes) * 100))} label="Estimated time used" /></div>
      )}
      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <LoadingRows rows={2} />
      ) : (
        data.total > 0 && (
          <>
            <ul className="divide-y border-t">{data.items.map((entry) => <EntryRow key={entry.id} taskId={task.id} entry={entry} />)}</ul>
            {data.total > PAGE_SIZE && <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />}
          </>
        )
      )}
      {task.access.actions.includes("LOG_TIME") && <TimeForm taskId={task.id} />}
    </Panel>
  );
}
