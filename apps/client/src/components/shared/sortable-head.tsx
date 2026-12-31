// Table heading that changes the sorting, which the API does.

import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

import { TableHead } from "@/components/ui/table";
import type { SortDirection } from "@/types/common";

interface Sort<Field extends string> {
  by: Field;
  direction: SortDirection;
}

interface SortableHeadProps<Field extends string> {
  field: Field;
  label: string;
  /** Leave out for a table that cannot be sorted. */
  sort?: Sort<Field>;
  onSortChange?: (sort: Sort<Field>) => void;
}

export function SortableHead<Field extends string>({ field, label, sort, onSortChange }: SortableHeadProps<Field>) {
  if (!sort || !onSortChange) return <TableHead>{label}</TableHead>;

  const isActive = sort.by === field;
  const Icon = !isActive ? ArrowUpDown : sort.direction === "asc" ? ArrowUp : ArrowDown;

  return (
    <TableHead aria-sort={isActive ? (sort.direction === "asc" ? "ascending" : "descending") : undefined}>
      <button
        type="button"
        className="-mx-1 inline-flex items-center gap-1 rounded px-1 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        onClick={() => onSortChange({ by: field, direction: isActive && sort.direction === "asc" ? "desc" : "asc" })}
      >
        {label}
        <Icon aria-hidden className={isActive ? "size-3.5 text-primary" : "size-3.5 opacity-50"} />
      </button>
    </TableHead>
  );
}
