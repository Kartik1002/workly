// Time report: who spent how much on what, and how it compares with the estimates.

"use client";

import { formatEffort, type TimeByTaskPage } from "@workly/shared";
import { Timer, X } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useState } from "react";

import { ExportButton } from "@/components/shared/export-button";
import { DateFilter } from "@/components/shared/fields";
import { PageHeader, Panel } from "@/components/shared/page";
import { Pagination } from "@/components/shared/pagination";
import { ProjectPicker } from "@/components/shared/search-picker";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTimeByTask, useTimeReport } from "@/hooks/use-time";
import { today } from "@/lib/dates";
import type { Option } from "@/lib/task-meta";
import { cn } from "@/lib/utils";
import { timeExportPath } from "@/services/time.service";

import { TimeBalance } from "./time-balance";

const PAGE_SIZE = 10;

interface Choices {
  project?: Option;
  from: string;
  to: string;
}

/** The current month up to now. */
const thisMonth = (): Choices => ({ from: `${today().slice(0, 7)}-01`, to: "" });

/** One bar per row on a common scale. The exact time is written next to it. */
function TimeBar({ label, minutes, longest, children }: { label: string; minutes: number; longest: number; children: ReactNode }) {
  return (
    <li className="space-y-1.5 px-4 py-2.5 text-sm" title={`${label}: ${formatEffort(minutes)}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2">{children}</span>
        <span className="shrink-0 font-medium tabular-nums">{formatEffort(minutes)}</span>
      </div>
      <div aria-hidden className="h-1.5 rounded-full bg-primary/12">
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(1, (minutes / longest) * 100)}%` }} />
      </div>
    </li>
  );
}

const describeCount = (shown: number, total: number, noun: string) => (shown < total ? `Showing ${shown} of ${total} ${noun}` : undefined);

function TaskTimeTable({ items }: { items: TimeByTaskPage["items"] }) {
  return (
    <Table className="min-w-3xl">
      <TableHeader>
        <TableRow className="hover:bg-transparent [&>th]:h-9 [&>th]:text-xs [&>th]:text-muted-foreground [&>th:first-child]:pl-4">
          <TableHead>Task</TableHead>
          <TableHead>Project</TableHead>
          <TableHead className="text-right">In this period</TableHead>
          <TableHead className="text-right">In total</TableHead>
          <TableHead className="text-right">Estimate</TableHead>
          <TableHead>Balance</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map(({ task, project, minutes, totalMinutes, estimateMinutes }) => (
          <TableRow key={task.id} className="[&>td]:py-2.5 [&>td:first-child]:pl-4">
            <TableCell className="max-w-80">
              <Link href={`/tasks/${task.id}`} title={task.title} className="flex items-baseline gap-2.5 hover:text-primary">
                <span className="w-14 shrink-0 font-mono text-xs text-muted-foreground">{task.key}</span>
                <span className="truncate font-medium">{task.title}</span>
              </Link>
            </TableCell>
            <TableCell className="max-w-44 truncate text-muted-foreground">{project.name}</TableCell>
            <TableCell className="text-right font-medium tabular-nums">{formatEffort(minutes)}</TableCell>
            <TableCell className="text-right tabular-nums">{formatEffort(totalMinutes)}</TableCell>
            <TableCell className="text-right tabular-nums">{estimateMinutes === null ? "–" : formatEffort(estimateMinutes)}</TableCell>
            <TableCell className="text-sm"><TimeBalance minutes={totalMinutes} estimateMinutes={estimateMinutes} /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function TimeView() {
  const [choices, setChoices] = useState(thisMonth);
  const [page, setPage] = useState(1);
  const { project, from, to } = choices;
  const isRangeValid = !from || !to || from <= to;
  const filters = { projectId: project?.value, from: from || undefined, to: to || undefined };
  const report = useTimeReport(filters, isRangeValid);
  const tasks = useTimeByTask(filters, page, PAGE_SIZE, isRangeValid);
  const change = (next: Partial<Choices>) => {
    setChoices({ ...choices, ...next });
    setPage(1);
  };
  const { data } = report;
  const error = report.error ?? tasks.error;

  return (
    <>
      <PageHeader
        title="Time"
        description={data?.isPersonal ? "The time you logged on tasks." : "Time logged on tasks, and how it compares with the estimates."}
        actions={
          <>
            <ProjectPicker className="w-44" placeholder="All projects" value={project} onChange={(value) => change({ project: value })} />
            <DateFilter label="Worked from" value={from} onChange={(value) => change({ from: value })} />
            <DateFilter label="to" value={to} onChange={(value) => change({ to: value })} />
            {(project || from || to) && <Button variant="ghost" size="sm" onClick={() => change({ project: undefined, from: "", to: "" })}><X aria-hidden />Clear</Button>}
            <ExportButton path={timeExportPath(filters)} isDisabled={!isRangeValid} />
          </>
        }
      />
      {!isRangeValid && <p role="alert" className="text-sm text-danger">The end date must be on or after the start date.</p>}
      {error && isRangeValid ? (
        <Panel><ErrorState error={error} onRetry={() => void Promise.all([report.refetch(), tasks.refetch()])} /></Panel>
      ) : !data || !tasks.data ? (
        <Panel><LoadingRows rows={8} /></Panel>
      ) : data.totalMinutes === 0 ? (
        <Panel><EmptyState icon={Timer} title="No time in this period" description="Open a task and use “Log time” there." /></Panel>
      ) : (
        <div aria-busy={report.isPlaceholderData} className={cn("space-y-5 transition-opacity", report.isPlaceholderData && "opacity-60")}>
          <p className="text-sm">Together <strong className="text-base font-semibold">{formatEffort(data.totalMinutes)}</strong></p>
          <div className={cn("grid items-start gap-5", !data.isPersonal && "lg:grid-cols-2")}>
            {!data.isPersonal && (
              <Panel title="By person" description={describeCount(data.people.items.length, data.people.total, "people")}>
                <ul className="divide-y border-t">
                  {data.people.items.map(({ user, minutes }) => (
                    <TimeBar key={user.id} label={user.name} minutes={minutes} longest={data.people.items[0]?.minutes ?? 1}>
                      <UserAvatar user={user} size="sm" /><span className="truncate">{user.name}</span>
                    </TimeBar>
                  ))}
                </ul>
              </Panel>
            )}
            <Panel title="By project" description={describeCount(data.projects.items.length, data.projects.total, "projects")}>
              <ul className="divide-y border-t">
                {data.projects.items.map(({ project: { id, name }, minutes }) => (
                  <TimeBar key={id} label={name} minutes={minutes} longest={data.projects.items[0]?.minutes ?? 1}>
                    <Link href={`/projects/${id}`} className="truncate hover:text-primary hover:underline">{name}</Link>
                  </TimeBar>
                ))}
              </ul>
            </Panel>
          </div>
          <Panel title="By task" description="The balance compares the estimate with all time on the task, by everyone and in any period.">
            <TaskTimeTable items={tasks.data.items} />
            <Pagination page={page} pageSize={PAGE_SIZE} total={tasks.data.total} onPageChange={setPage} />
          </Panel>
        </div>
      )}
    </>
  );
}
