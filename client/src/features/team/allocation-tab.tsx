// Tab with everyone's allocation, in pages.

"use client";

import { useState } from "react";

import { SearchInput } from "@/components/shared/fields";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePermission } from "@/providers/session-provider";

import { AllocationTable } from "./allocation-table";

export function AllocationTab() {
  const [search, setSearch] = useState("");
  const seesEveryProject = usePermission("project:read_all");
  const debouncedSearch = useDebouncedValue(search);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SearchInput label="Search employee or project" value={search} onChange={setSearch} />
        {!seesEveryProject && <p className="text-xs text-muted-foreground">Shows only the projects you are in.</p>}
      </div>
      {/* A new search starts again on the first page. */}
      <AllocationTable key={debouncedSearch} search={debouncedSearch} />
    </div>
  );
}
