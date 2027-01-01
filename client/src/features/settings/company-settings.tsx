// Lets administrators change the company's name and time zone.

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { type UpdateCompanySettingsInput, updateCompanySettingsInputSchema } from "@workly/shared";
import { useMemo } from "react";
import { Controller, useForm } from "react-hook-form";

import { FormField, SelectField } from "@/components/shared/fields";
import { Panel } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUpdateCompany } from "@/hooks/use-settings";
import { listTimeZones } from "@/lib/time-zones";
import { useCurrentUser } from "@/providers/session-provider";

/** Only for people with `organization:manage`. */
export function CompanySettings() {
  const { organization: { name, timeZone } } = useCurrentUser();
  const update = useUpdateCompany();
  const timeZones = useMemo(() => listTimeZones(timeZone).map((zone) => ({ value: zone, label: zone.replaceAll("_", " ") })), [timeZone]);
  const { register, control, handleSubmit, formState: { errors, isDirty } } = useForm<UpdateCompanySettingsInput>({
    resolver: zodResolver(updateCompanySettingsInputSchema),
    // Follows what was saved, here or by another administrator, but keeps what is being typed.
    values: { name, timeZone },
    resetOptions: { keepDirtyValues: true },
  });
  const onSubmit = handleSubmit((values) => update.mutate(values));

  return (
    <Panel title="Company" description="What everyone in the company sees.">
      <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4 px-4 pb-4">
        <FormField label="Company name" error={errors.name?.message}>
          {(field) => <Input {...field} {...register("name")} autoComplete="organization" />}
        </FormField>
        <FormField label="Time zone" error={errors.timeZone?.message} hint="Decides when a day begins and ends: what is due today, what is overdue, and when reminders are sent.">
          {({ id }) => (
            <Controller
              control={control}
              name="timeZone"
              render={({ field }) => <SelectField id={id} label="Time zone" value={field.value} options={timeZones} onChange={field.onChange} className="w-full" />}
            />
          )}
        </FormField>
        <div className="flex justify-end">
          <Button type="submit" disabled={!isDirty || update.isPending}>{update.isPending ? "Saving…" : "Save"}</Button>
        </div>
      </form>
    </Panel>
  );
}
