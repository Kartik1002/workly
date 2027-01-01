// Route /team/:userId: one employee.

import type { Metadata } from "next";

import { RequirePermission } from "@/components/shared/require-permission";
import { EmployeePage } from "@/features/team/employee-page";

export const metadata: Metadata = { title: "Employee" };

export default function Page() {
  return (
    <RequirePermission permission="user:read">
      <EmployeePage />
    </RequirePermission>
  );
}
