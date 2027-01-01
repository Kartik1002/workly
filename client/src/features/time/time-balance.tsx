// Says how logged time compares with the estimate.

import { formatEffort } from "@workly/shared";

export function TimeBalance({ minutes, estimateMinutes }: { minutes: number; estimateMinutes: number | null }) {
  if (estimateMinutes === null) return <span className="text-muted-foreground">No estimate</span>;
  const rest = estimateMinutes - minutes;
  if (rest < 0) return <span className="font-medium text-danger">{formatEffort(-rest)} over</span>;
  return <span className="text-muted-foreground">{rest === 0 ? "Fully used" : `${formatEffort(rest)} left`}</span>;
}
