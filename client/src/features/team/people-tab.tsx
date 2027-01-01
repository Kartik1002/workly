// Employee list with search, filters, sorting and pages.

"use client";

import { ROLE_NAMES, type UserStatus } from "@workly/shared";
import { Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ExportButton } from "@/components/shared/export-button";
import { FilterSelect, SearchInput } from "@/components/shared/fields";
import { MultiSelect } from "@/components/shared/multi-select";
import { Panel } from "@/components/shared/page";
import { Pagination } from "@/components/shared/pagination";
import { SortableHead } from "@/components/shared/sortable-head";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { UserLine } from "@/components/shared/user-avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useDepartments, useEmployees, useSkills } from "@/hooks/use-employees";
import { formatDate } from "@/lib/dates";
import { type Option, ROLE_OPTIONS, toOptions } from "@/lib/task-meta";
import { cn } from "@/lib/utils";
import { employeeExportPath } from "@/services/employees.service";
import type { EmployeeSort, UserRole } from "@/types/user";

import { AccountStatus, SkillList } from "./employee-badges";
import { EmployeeMenu } from "./employee-actions";

const PAGE_SIZE = 10;
const STATUS_OPTIONS: Option<UserStatus>[] = [
  { value: "ACTIVE", label: "Active" },
  { value: "DEACTIVATED", label: "Deactivated" },
];

interface PeopleTabProps {
  skillIds: string[];
  onSkillIdsChange: (skillIds: string[]) => void;
}

export function PeopleTab({ skillIds, onSkillIdsChange }: PeopleTabProps) {
  const [search, setSearch] = useState("");
  const [departmentId, setDepartmentId] = useState<string>();
  const [role, setRole] = useState<UserRole>();
  const [status, setStatus] = useState<UserStatus | undefined>("ACTIVE");
  const [sort, setSort] = useState<EmployeeSort>({ by: "name", direction: "asc" });
  const [page, setPage] = useState(1);
  const { data: departments = [] } = useDepartments();
  const { data: skills = [] } = useSkills();

  const filters = { search: useDebouncedValue(search), departmentId, role, skillIds, status, sortBy: sort.by, sortDirection: sort.direction };
  const { data, error, isPending, isPlaceholderData, refetch } = useEmployees({ ...filters, page, pageSize: PAGE_SIZE });

  // The last person on the last page can disappear, for example when they are deactivated.
  const lastPage = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));
  if (data && !isPlaceholderData && page > lastPage) setPage(lastPage);

  /** A new filter gives different results, so return to the first page. */
  const withPageReset =
    <T,>(update: (value: T) => void) =>
    (value: T) => {
      update(value);
      setPage(1);
    };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput label="Search name or email" value={search} onChange={withPageReset(setSearch)} />
        <FilterSelect label="Department" allLabel="All departments" value={departmentId} options={toOptions(departments)} onChange={withPageReset(setDepartmentId)} />
        <FilterSelect label="Role" allLabel="All roles" value={role} options={ROLE_OPTIONS} onChange={withPageReset(setRole)} />
        <MultiSelect label="Skills" placeholder="All skills" selected={skillIds} options={toOptions(skills)} onChange={withPageReset(onSkillIdsChange)} />
        <FilterSelect label="Account status" allLabel="Any status" value={status} options={STATUS_OPTIONS} onChange={withPageReset(setStatus)} />
        <div className="ml-auto"><ExportButton path={employeeExportPath(filters)} /></div>
      </div>
      <Panel className={cn("transition-opacity", isPlaceholderData && "opacity-60")}>
        {error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : isPending ? (
          <LoadingRows rows={8} />
        ) : (
          <>
            {data.items.length === 0 ? (
              <EmptyState icon={Users} title="No one found" description="Change the search or filters." />
            ) : (
              <Table className="min-w-5xl">
                <TableHeader>
                  <TableRow className="hover:bg-transparent [&>th]:h-9 [&>th]:text-xs [&>th]:text-muted-foreground [&>th:first-child]:pl-4">
                    <SortableHead field="name" label="Name" sort={sort} onSortChange={withPageReset(setSort)} />
                    <TableHead>Email</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Skills</TableHead>
                    <SortableHead field="joinedAt" label="Joined" sort={sort} onSortChange={withPageReset(setSort)} />
                    <TableHead>Status</TableHead>
                    <TableHead><span className="sr-only">Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((employee) => (
                    <TableRow key={employee.id} className="[&>td:first-child]:pl-4">
                      <TableCell>
                        <Link href={`/team/${employee.id}`} className="block rounded hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                          <UserLine user={employee} />
                        </Link>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{employee.email}</TableCell>
                      <TableCell>{employee.department?.name ?? <span className="text-muted-foreground">None</span>}</TableCell>
                      <TableCell>{ROLE_NAMES[employee.role.key]}</TableCell>
                      <TableCell><SkillList skills={employee.skills} className="max-w-60" /></TableCell>
                      <TableCell className="text-muted-foreground">{formatDate(employee.joinedAt)}</TableCell>
                      <TableCell><AccountStatus isActive={employee.isActive} /></TableCell>
                      <TableCell className="text-right"><EmployeeMenu employee={employee} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />
          </>
        )}
      </Panel>
    </div>
  );
}
