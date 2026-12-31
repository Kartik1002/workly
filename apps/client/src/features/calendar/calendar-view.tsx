// Month view of tasks by due date. It loads only the days on screen.

"use client";

import type { Task } from "@workly/shared";
import { CalendarCheck, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { PriorityLabel, StatusDot } from "@/components/shared/badges";
import { PageHeader, Panel } from "@/components/shared/page";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { AvatarStack } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { useTasks } from "@/hooks/use-tasks";
import { addDays, formatDate, parseDateString, today, toDateString } from "@/lib/dates";
import { TASK_STATUS_META } from "@/lib/task-meta";
import { cn } from "@/lib/utils";
import type { DateString } from "@/types/common";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MAX_VISIBLE = 3;
/** The most the API returns at once. */
const MAX_TASKS = 100;
const monthFormat = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });

function startOfMonth(date: DateString): DateString {
  return `${date.slice(0, 7)}-01`;
}

function shiftMonth(month: DateString, offset: number): DateString {
  const date = parseDateString(month);
  return toDateString(new Date(date.getFullYear(), date.getMonth() + offset, 1));
}

/** Whole weeks, Monday to Sunday, that cover the month. */
function getCalendarDays(month: DateString): DateString[] {
  const mondayOffset = (parseDateString(month).getDay() + 6) % 7;
  const first = addDays(month, -mondayOffset);
  const nextMonth = shiftMonth(month, 1);
  const days: DateString[] = [];
  for (let day = first; day < nextMonth || days.length % 7 !== 0; day = addDays(day, 1)) days.push(day);
  return days;
}

function DayCell({ day, tasks, isOutside, isSelected, onSelect }: { day: DateString; tasks: Task[]; isOutside: boolean; isSelected: boolean; onSelect: () => void }) {
  const isToday = day === today();
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      aria-label={`${formatDate(day)}, ${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`}
      onClick={onSelect}
      className={cn(
        "flex min-h-14 min-w-0 flex-col gap-1 border-t border-l p-1 text-left align-top outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:min-h-28 md:p-1.5",
        isOutside && "bg-muted/50 text-muted-foreground",
        isSelected && "ring-2 ring-primary ring-inset",
      )}
    >
      <span className={cn("flex size-6 items-center justify-center rounded-full text-xs tabular-nums", isToday && "bg-primary font-semibold text-primary-foreground")}>
        {Number(day.slice(8))}
      </span>
      <span className="hidden min-w-0 flex-col gap-1 md:flex">
        {tasks.slice(0, MAX_VISIBLE).map((task) => (
          <span key={task.id} className="flex items-center gap-1.5 rounded bg-secondary px-1.5 py-0.5 text-xs">
            <StatusDot color={TASK_STATUS_META[task.status].color} />
            <span className="truncate">{task.title}</span>
          </span>
        ))}
        {tasks.length > MAX_VISIBLE && <span className="px-1.5 text-xs text-muted-foreground">+{tasks.length - MAX_VISIBLE} more</span>}
      </span>
      <span className="flex flex-wrap gap-0.5 px-1 md:hidden">
        {tasks.slice(0, 4).map((task) => <StatusDot key={task.id} color={TASK_STATUS_META[task.status].color} />)}
      </span>
    </button>
  );
}

function CalendarMonth() {
  const [month, setMonth] = useState(() => startOfMonth(today()));
  const [selectedDay, setSelectedDay] = useState(today);
  const days = getCalendarDays(month);
  const { data, error, refetch } = useTasks({ dueFrom: days[0], dueTo: days.at(-1), sortBy: "priority", sortDirection: "asc", pageSize: MAX_TASKS });
  const tasksOn = (day: DateString) => data?.items.filter((task) => task.dueDate === day) ?? [];
  const selectedTasks = tasksOn(selectedDay);

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <Panel>
        <div className="flex items-center gap-1 px-4 py-3">
          <h2 className="mr-auto text-sm font-semibold" aria-live="polite">{monthFormat.format(parseDateString(month))}</h2>
          <Button variant="outline" size="sm" onClick={() => { setMonth(startOfMonth(today())); setSelectedDay(today()); }}>Today</Button>
          <Button variant="outline" size="icon-sm" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft /></Button>
          <Button variant="outline" size="icon-sm" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight /></Button>
        </div>
        {error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : (
          <>
            {data && data.total > data.items.length && (
              <p role="status" className="border-t px-4 py-2 text-xs text-muted-foreground">Showing the {data.items.length} most important of {data.total} tasks. Use the date filter in All Tasks to see the rest.</p>
            )}
            <div aria-hidden className="grid grid-cols-7 border-t py-1.5 text-center text-xs text-muted-foreground">
              {WEEKDAYS.map((weekday) => <span key={weekday}>{weekday}</span>)}
            </div>
            <div className="grid grid-cols-7 [&>*:nth-child(7n+1)]:border-l-0">
              {days.map((day) => (
                <DayCell
                  key={day}
                  day={day}
                  tasks={tasksOn(day)}
                  isOutside={startOfMonth(day) !== month}
                  isSelected={day === selectedDay}
                  onSelect={() => setSelectedDay(day)}
                />
              ))}
            </div>
          </>
        )}
      </Panel>
      <Panel title={formatDate(selectedDay)} description={`${selectedTasks.length} due`}>
        {selectedTasks.length === 0 ? (
          <EmptyState icon={CalendarCheck} title="Nothing due" />
        ) : (
          <ul className="divide-y border-t">
            {selectedTasks.map((task) => (
              <li key={task.id} className="space-y-2 px-4 py-3 text-sm">
                <Link href={`/tasks/${task.id}`} className="font-medium hover:text-primary">{task.title}</Link>
                <p className="text-xs text-muted-foreground">{task.project.name} · {TASK_STATUS_META[task.status].label}</p>
                <div className="flex items-center justify-between"><PriorityLabel priority={task.priority} /><AvatarStack users={task.assignee ? [task.assignee] : []} /></div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

export function CalendarView() {
  return (
    <>
      <PageHeader title="Calendar" description="Tasks by due date." />
      <CalendarMonth />
    </>
  );
}
