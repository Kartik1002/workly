"use client";

import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { StatusDot } from "@/components/shared/badges";
import { PRIORITY_META, TASK_STATUS_META } from "@/lib/task-meta";
import type { AdminDashboard, MemberWorkload } from "@/types/dashboard";

const AXIS_TICK = { fill: "var(--muted-foreground)", fontSize: 12 };
const ROW_HEIGHT = 34;

function TooltipBox({ title, rows }: { title: string; rows: { label: string; value: number; color: string }[] }) {
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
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

/** The same numbers as the chart, for screen readers. */
function ChartTable({ caption, columns, rows }: { caption: string; columns: string[]; rows: (string | number)[][] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>{columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row[0]}>{row.map((cell, index) => <td key={columns[index]}>{cell}</td>)}</tr>
        ))}
      </tbody>
    </table>
  );
}

export function StatusChart({ data }: { data: AdminDashboard["tasksByStatus"] }) {
  const rows = data.map(({ status, count }) => ({ ...TASK_STATUS_META[status], status, count }));

  return (
    <div className="px-4 pb-4">
      <div aria-hidden style={{ height: rows.length * ROW_HEIGHT }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 28, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <XAxis type="number" hide domain={[0, "dataMax"]} />
            <YAxis type="category" dataKey="label" width={84} axisLine={false} tickLine={false} tick={AXIS_TICK} />
            <Tooltip
              cursor={{ fill: "var(--muted)" }}
              content={({ active, payload }) => {
                const row = rows.find((candidate) => candidate === payload?.[0]?.payload || candidate.label === payload?.[0]?.payload?.label);
                return active && row ? <TooltipBox title={row.label} rows={[{ label: "tasks", value: row.count, color: row.color }]} /> : null;
              }}
            />
            <Bar dataKey="count" barSize={14} radius={[0, 4, 4, 0]} isAnimationActive={false}>
              {rows.map((row) => <Cell key={row.status} fill={row.color} />)}
              <LabelList dataKey="count" position="right" fill="var(--foreground)" fontSize={12} fontWeight={500} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartTable caption="Tasks by status" columns={["Status", "Tasks"]} rows={rows.map((row) => [row.label, row.count])} />
    </div>
  );
}

export function PriorityChart({ data }: { data: AdminDashboard["tasksByPriority"] }) {
  const total = data.reduce((sum, entry) => sum + entry.count, 0);

  return (
    <div className="space-y-5 px-4 pb-4">
      <p>
        <span className="text-4xl font-semibold tracking-tight">{total}</span>{" "}
        <span className="text-sm text-muted-foreground">open tasks</span>
      </p>
      <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">
        {data
          .filter((entry) => entry.count > 0)
          .map(({ priority, count }) => (
            <div
              key={priority}
              title={`${PRIORITY_META[priority].label}: ${count}`}
              style={{ flexGrow: count, backgroundColor: PRIORITY_META[priority].color }}
            />
          ))}
      </div>
      <dl className="space-y-2.5 text-sm">
        {data.map(({ priority, count }) => (
          <div key={priority} className="flex items-center gap-2">
            <dt className="flex flex-1 items-center gap-2">
              <StatusDot color={PRIORITY_META[priority].color} />
              {PRIORITY_META[priority].label}
            </dt>
            <dd className="font-medium tabular-nums">{count}</dd>
            <dd className="w-10 text-right text-xs text-muted-foreground tabular-nums">
              {total === 0 ? 0 : Math.round((count / total) * 100)}%
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const WORKLOAD_SERIES = [
  { key: "onTrackCount", label: "On track", color: "var(--chart-on-track)" },
  { key: "overdueCount", label: "Overdue", color: "var(--chart-overdue)" },
] as const;

export function WorkloadChart({ data }: { data: MemberWorkload[] }) {
  const rows = data.map((entry) => ({ ...entry, name: entry.member.name }));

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
      <div aria-hidden style={{ height: rows.length * ROW_HEIGHT + 24 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 12, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={AXIS_TICK} height={24} />
            <YAxis type="category" dataKey="name" width={124} axisLine={false} tickLine={false} tick={AXIS_TICK} interval={0} />
            <Tooltip
              cursor={{ fill: "var(--muted)" }}
              content={({ active, label }) => {
                const row = rows.find((candidate) => candidate.name === label);
                return active && row ? (
                  <TooltipBox title={row.name} rows={WORKLOAD_SERIES.map((series) => ({ label: series.label, color: series.color, value: row[series.key] }))} />
                ) : null;
              }}
            />
            {WORKLOAD_SERIES.map((series) => (
              // The card-colored outline leaves a small gap between touching segments.
              <Bar key={series.key} dataKey={series.key} stackId="tasks" barSize={14} fill={series.color} stroke="var(--card)" strokeWidth={2} radius={3} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption="Open tasks by team member"
        columns={["Team member", "On track", "Overdue"]}
        rows={rows.map((row) => [row.name, row.onTrackCount, row.overdueCount])}
      />
    </div>
  );
}
