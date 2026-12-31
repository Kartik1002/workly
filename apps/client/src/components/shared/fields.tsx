// Form fields and filters, with labels and error messages for screen readers.

"use client";

import { Search } from "lucide-react";
import { type ReactNode, useId } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Option } from "@/lib/task-meta";
import { cn } from "@/lib/utils";

interface SelectFieldProps<Value extends string> {
  label: string;
  value: Value;
  options: Option<Value>[];
  onChange: (value: Value) => void;
  disabled?: boolean;
  className?: string;
  id?: string;
}

export function SelectField<Value extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
  className,
  id,
}: SelectFieldProps<Value>) {
  return (
    <Select
      items={options}
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}
    >
      <SelectTrigger id={id} aria-label={label} className={cn("bg-card", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start">
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const ALL = "ALL";

interface FilterSelectProps<Value extends string> {
  label: string;
  allLabel: string;
  value: Value | undefined;
  options: Option<Value>[];
  onChange: (value: Value | undefined) => void;
}

/** A select whose first option clears the filter. */
export function FilterSelect<Value extends string>({ label, allLabel, value, options, onChange }: FilterSelectProps<Value>) {
  return (
    <SelectField<Value | typeof ALL>
      label={label}
      value={value ?? ALL}
      options={[{ value: ALL, label: allLabel }, ...options]}
      onChange={(next) => onChange(next === ALL ? undefined : (next as Value))}
    />
  );
}

export function SearchInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="relative w-full sm:w-64">
      <Search aria-hidden className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        maxLength={100}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="bg-card pl-8"
      />
    </div>
  );
}

export function DateFilter({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground">
      {label}
      <Input type="date" className="w-auto bg-card text-foreground" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

interface FormFieldProps {
  label: string;
  error?: string;
  hint?: string;
  className?: string;
  /** Receives the attributes that connect the control to its label and error. */
  children: (control: { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined }) => ReactNode;
}

export function FormField({ label, error, hint, className, children }: FormFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;

  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children({ id, "aria-invalid": error !== undefined, "aria-describedby": message ? messageId : undefined })}
      {message && (
        <p id={messageId} className={cn("text-xs", error ? "text-red-700" : "text-muted-foreground")}>
          {message}
        </p>
      )}
    </div>
  );
}
