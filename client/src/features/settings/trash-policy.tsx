// Lets administrators choose how long deleted tasks are kept.

"use client";

import type { TrashPolicy as Policy, TrashRetentionDays } from "@workly/shared";
import { useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { SelectField } from "@/components/shared/fields";
import { Panel } from "@/components/shared/page";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { useTrashPolicy, useUpdateTrashPolicy } from "@/hooks/use-settings";
import { formatTimestampDate } from "@/lib/dates";

function RetentionSetting({ policy: { retentionDays, options, changedBy, changedAt } }: { policy: Policy }) {
  const update = useUpdateTrashPolicy();
  const [toConfirm, setToConfirm] = useState<Policy["options"][number]>();
  const save = (days: TrashRetentionDays) => update.mutate({ retentionDays: days }, { onSettled: () => setToConfirm(undefined) });

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-4 text-sm">
      <p className="text-muted-foreground">
        {changedBy && changedAt ? `Last changed by ${changedBy.name} on ${formatTimestampDate(changedAt)}` : "Not changed yet"}
      </p>
      <SelectField
        label="Keep deleted tasks for"
        value={String(retentionDays)}
        options={options.map(({ days }) => ({ value: String(days), label: `${days} days` }))}
        disabled={update.isPending}
        onChange={(value) => {
          const option = options.find(({ days }) => String(days) === value);
          if (!option || option.days === retentionDays) return;
          // A shorter time also counts for tasks that are in the trash now. A longer one harms nothing.
          if (option.days < retentionDays) setToConfirm(option);
          else save(option.days);
        }}
      />
      {toConfirm && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setToConfirm(undefined)}
          title={`Keep deleted tasks for only ${toConfirm.days} days?`}
          description={
            toConfirm.expiredTasks === 0
              ? "This also applies to tasks that are in the trash now. None of them has been there that long yet."
              : `This also applies to tasks that are in the trash now. The next clean-up permanently removes ${toConfirm.expiredTasks === 1 ? "1 task" : `${toConfirm.expiredTasks} tasks`}. This cannot be undone.`
          }
          confirmLabel="Shorten the time"
          isPending={update.isPending}
          onConfirm={() => save(toConfirm.days)}
        />
      )}
    </div>
  );
}

/** Only for people with `organization:manage`. */
export function TrashPolicy() {
  const { data: policy, error, refetch } = useTrashPolicy();
  return (
    <Panel title="Trash" description="How long deleted tasks can be restored before they are removed for good, for the whole company.">
      {policy ? <RetentionSetting policy={policy} /> : error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows rows={1} />}
    </Panel>
  );
}
