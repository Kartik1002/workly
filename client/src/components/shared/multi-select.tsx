// Field for choosing several options.

"use client";

import { ChevronDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Option } from "@/lib/task-meta";
import { cn } from "@/lib/utils";

interface MultiSelectProps {
  label: string;
  /** Shown while nothing is selected. */
  placeholder: string;
  selected: string[];
  options: Option[];
  onChange: (values: string[]) => void;
  id?: string;
  className?: string;
}

/** A searchable list where several options can be chosen. */
export function MultiSelect({ label, placeholder, selected, options, onChange, id, className }: MultiSelectProps) {
  const names = options.filter((option) => selected.includes(option.value)).map((option) => option.label);

  const toggle = (value: string) => {
    onChange(selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value]);
  };

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            aria-label={`${label}: ${names.join(", ") || "none selected"}`}
            className={cn("max-w-64 justify-between bg-card font-normal", className)}
          />
        }
      >
        <span className={cn("truncate", names.length === 0 && "text-muted-foreground")}>{names.join(", ") || placeholder}</span>
        <ChevronDown aria-hidden className="text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-0">
        <Command>
          <CommandInput placeholder={`Find ${label.toLowerCase()}`} />
          <CommandList>
            <CommandEmpty>Nothing matches.</CommandEmpty>
            {options.map((option) => {
              const isSelected = selected.includes(option.value);
              return (
                <CommandItem
                  key={option.value}
                  // Unique, and still searchable by name.
                  value={`${option.label} ${option.value}`}
                  data-checked={isSelected}
                  aria-label={`${option.label}${isSelected ? ", selected" : ""}`}
                  onSelect={() => toggle(option.value)}
                >
                  <span className="truncate">{option.label}</span>
                </CommandItem>
              );
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
