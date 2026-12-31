// Progress in percent, as calculated by the API.

import type { Progress } from "@workly/shared";

export function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-primary/12"
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
      </div>
      <span className="w-9 text-right text-xs font-medium tabular-nums">{value}%</span>
    </div>
  );
}

/** Progress as the API calculated it. Without eligible tasks there is nothing to measure, which is not the same as 0%. */
export function TaskProgress({ progress, label }: { progress: Progress; label: string }) {
  if (progress.percent === null) return <p className="text-xs text-muted-foreground">No tasks to measure yet</p>;
  return (
    <div className="space-y-1">
      <ProgressBar value={progress.percent} label={label} />
      <p className="text-xs text-muted-foreground tabular-nums">{progress.completedTasks} of {progress.eligibleTasks} tasks completed</p>
    </div>
  );
}
