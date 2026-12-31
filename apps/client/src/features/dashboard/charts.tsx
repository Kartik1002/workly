// The four charts of the report dashboard, drawn with Recharts. The API has already counted everything.

"use client";

import type { ReportDashboard } from "@workly/shared";
import { ChartNoAxesColumn } from "lucide-react";
import type { ReactNode } from "react";
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { EmptyState } from "@/components/shared/states";
import { PRIORITY_META, TASK_STATUS_META } from "@/lib/task-meta";

const AXIS_TICK = { fill: "var(--muted-foreground)", fontSize: 12 };
const ROW_HEIGHT = 34;
const NAME_LENGTH = 18;

/** Every row has an ID, because two people or projects can have the same name. */
interface Row {
  id: string;
  label: string;
}

/** On one line: Recharts breaks a label at normal spaces. */
const shorten = (name: string) =>
  (name.length > NAME_LENGTH ? `${name.slice(0, NAME_LENGTH - 1).trimEnd()}…` : name).replaceAll(" ", "\u00a0");
/** Recharts leaves out the label of a bar without width, so a 0 gets an invisible one. */
const MIN_WIDTH = 1;
const barColor = (value: number, color: string) => (value === 0 ? "transparent" : color);

function TooltipBox({ title, rows }: { title: string; rows: { label: string; value: number | string; color: string }[] }) {
  return (
    <div className="max-w-64 rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="flex items-center gap-2">
          <span aria-hidden className="h-0.5 w-3 rounded" style={{ backgroundColor: row.color }} />
          <span className="font-semibold tabular-nums">{row.value}</span>
          <span className="text-muted-foreground">{row.label}</span>
        </p>
      ))}
    </div>
  );
}

/** The same numbers as the chart, for screen readers. Hidden by a box around it, because a table ignores a width of 1px. */
function ChartTable({ caption, columns, rows }: { caption: string; columns: string[]; rows: { id: string; cells: (string | number)[] }[] }) {
  return (
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>{columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => <tr key={row.id}>{row.cells.map((cell, index) => <td key={columns[index]}>{cell}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

interface HorizontalBarsProps<Item extends Row> {
  rows: Item[];
  labelWidth: number;
  max?: number;
  showAxis?: boolean;
  tooltip: (row: Item) => { label: string; value: number | string; color: string }[];
  children: ReactNode;
}

/** The frame that all charts share: names on the left, bars to the right, details on hover. */
function HorizontalBars<Item extends Row>({ rows, labelWidth, max, showAxis = false, tooltip, children }: HorizontalBarsProps<Item>) {
  const find = (id: unknown) => rows.find((row) => row.id === id);
  return (
    <div aria-hidden style={{ height: rows.length * ROW_HEIGHT + (showAxis ? 24 : 0) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 36, bottom: 0, left: 0 }} accessibilityLayer={false}>
          <XAxis type="number" hide={!showAxis} domain={[0, max ?? "dataMax"]} allowDecimals={false} axisLine={false} tickLine={false} tick={AXIS_TICK} height={24} />
          <YAxis type="category" dataKey="id" width={labelWidth} axisLine={false} tickLine={false} tick={AXIS_TICK} interval={0} tickFormatter={(id) => shorten(find(id)?.label ?? "")} />
          <Tooltip
            cursor={{ fill: "var(--muted)" }}
            content={({ active, label }) => {
              const row = find(label);
              return active && row ? <TooltipBox title={row.label} rows={tooltip(row)} /> : null;
            }}
          />
          {children}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const LABEL_STYLE = { position: "right", fill: "var(--foreground)", fontSize: 12, fontWeight: 500 } as const;

/** One bar for each status or priority, in their own order and colors. */
function CountChart({ caption, column, rows, labelWidth, emptyText }: { caption: string; column: string; rows: (Row & { count: number; color: string })[]; labelWidth: number; emptyText: string }) {
  if (rows.every((row) => row.count === 0)) return <EmptyState icon={ChartNoAxesColumn} title={emptyText} />;
  return (
    <div className="px-4 pb-4">
      <HorizontalBars rows={rows} labelWidth={labelWidth} tooltip={({ count, color }) => [{ label: count === 1 ? "task" : "tasks", value: count, color }]}>
        <Bar dataKey="count" barSize={14} minPointSize={MIN_WIDTH} radius={[0, 4, 4, 0]} isAnimationActive={false}>
          {rows.map((row) => <Cell key={row.id} fill={barColor(row.count, row.color)} />)}
          <LabelList dataKey="count" {...LABEL_STYLE} />
        </Bar>
      </HorizontalBars>
      <ChartTable caption={caption} columns={[column, "Tasks"]} rows={rows.map((row) => ({ id: row.id, cells: [row.label, row.count] }))} />
    </div>
  );
}

export function StatusChart({ data }: { data: ReportDashboard["tasksByStatus"] }) {
  const rows = data.map(({ status, count }) => ({ id: status, count, ...TASK_STATUS_META[status] }));
  return <CountChart caption="Tasks by status" column="Status" labelWidth={84} rows={rows} emptyText="No tasks to show" />;
}

export function PriorityChart({ data }: { data: ReportDashboard["tasksByPriority"] }) {
  const rows = data.map(({ priority, count }) => ({ id: priority, count, label: PRIORITY_META[priority].label, color: PRIORITY_META[priority].color }));
  return <CountChart caption="Open tasks by priority" column="Priority" labelWidth={64} rows={rows} emptyText="No open tasks" />;
}

export function ProgressChart({ projects }: { projects: ReportDashboard["projects"]["items"] }) {
  // Without tasks there is nothing to measure, which is not the same as 0%.
  const rows = projects.map(({ id, name, progress }) => ({
    id,
    label: name,
    ...progress,
    percent: progress.percent ?? 0,
    text: progress.percent === null ? "–" : `${progress.percent}%`,
  }));
  if (rows.length === 0) return <EmptyState icon={ChartNoAxesColumn} title="No projects to show" />;
  return (
    <div className="px-4 pb-4">
      <HorizontalBars
        rows={rows}
        labelWidth={128}
        max={100}
        tooltip={(row) =>
          row.eligibleTasks === 0
            ? [{ label: "No tasks yet", value: "", color: "var(--muted-foreground)" }]
            : [{ label: `(${row.completedTasks} of ${row.eligibleTasks} tasks completed)`, value: row.text, color: "var(--primary)" }]
        }
      >
        <Bar dataKey="percent" barSize={14} minPointSize={MIN_WIDTH} radius={[0, 4, 4, 0]} isAnimationActive={false}>
          {rows.map((row) => <Cell key={row.id} fill={barColor(row.percent, "var(--primary)")} />)}
          <LabelList dataKey="text" {...LABEL_STYLE} />
        </Bar>
      </HorizontalBars>
      <ChartTable
        caption="Project progress"
        columns={["Project", "Completed", "Completed tasks", "All tasks"]}
        rows={rows.map((row) => ({ id: row.id, cells: [row.label, row.text, row.completedTasks, row.eligibleTasks] }))}
      />
    </div>
  );
}

const WORKLOAD_SERIES = [
  { key: "onTrack", label: "On track", color: "var(--chart-on-track)" },
  { key: "overdue", label: "Overdue", color: "var(--chart-overdue)" },
] as const;

export function WorkloadChart({ team }: { team: NonNullable<ReportDashboard["team"]>["items"] }) {
  const rows = team
    .filter((member) => member.openTasks > 0)
    .map(({ user, openTasks, overdueTasks }) => ({ id: user.id, label: user.name, onTrack: openTasks - overdueTasks, overdue: overdueTasks }));
  if (rows.length === 0) return <EmptyState icon={ChartNoAxesColumn} title="Nobody has open tasks" />;

  return (
    <div className="px-4 pb-4">
      <ul className="mb-2 flex gap-4 text-xs text-muted-foreground">
        {WORKLOAD_SERIES.map((series) => (
          <li key={series.key} className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-sm" style={{ backgroundColor: series.color }} />
            {series.label}
          </li>
        ))}
      </ul>
      <HorizontalBars rows={rows} labelWidth={128} showAxis tooltip={(row) => WORKLOAD_SERIES.map(({ key, label, color }) => ({ label, color, value: row[key] }))}>
        {WORKLOAD_SERIES.map((series) => (
          // The card-colored outline leaves a small gap between touching segments.
          <Bar key={series.key} dataKey={series.key} stackId="tasks" barSize={14} fill={series.color} stroke="var(--card)" strokeWidth={2} radius={3} isAnimationActive={false} />
        ))}
      </HorizontalBars>
      <ChartTable caption="Open tasks by team member" columns={["Team member", "On track", "Overdue"]} rows={rows.map((row) => ({ id: row.id, cells: [row.label, row.onTrack, row.overdue] }))} />
    </div>
  );
}
