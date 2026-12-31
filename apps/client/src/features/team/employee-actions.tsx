// Actions for an employee: edit, deactivate and reactivate.

"use client";

import type { User } from "@workly/shared";
import { Ellipsis, Mail, Pencil, UserCheck, UserX } from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useEmployeeWork, useUpdateEmployee } from "@/hooks/use-employees";
import { useCurrentUser, usePermission } from "@/providers/session-provider";

import { EmployeeDialog } from "./employee-dialog";

function count(amount: number, noun: string): string {
  return `${amount} ${noun}${amount === 1 ? "" : "s"}`;
}

function DeactivateDialog({ employee, onClose }: { employee: User; onClose: () => void }) {
  const deactivate = useUpdateEmployee(employee.id, `${employee.name} was deactivated`);
  const { data } = useEmployeeWork(employee.id);
  const { openTasks = 0, managedProjects = 0 } = data?.workload ?? {};
  const commitments = [
    openTasks > 0 && ` They still have ${count(openTasks, "open task")}.`,
    managedProjects > 0 && ` They still manage ${count(managedProjects, "unfinished project")}.`,
  ].filter(Boolean).join("");

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Deactivate ${employee.name}?`}
      description={`They are signed out at once and cannot sign in again. Their tasks, comments and history stay. You can reactivate them later.${commitments}`}
      confirmLabel="Deactivate"
      isPending={deactivate.isPending}
      onConfirm={() => deactivate.mutate({ isActive: false }, { onSuccess: onClose })}
    />
  );
}

/** What the signed-in person can do with an employee, and the dialogs for it. */
function useEmployeeActions(employee: User) {
  const currentUser = useCurrentUser();
  const canManage = usePermission("user:manage");
  const reactivate = useUpdateEmployee(employee.id, `${employee.name} was reactivated`);
  const [openDialog, setOpenDialog] = useState<"edit" | "deactivate">();
  const close = () => setOpenDialog(undefined);

  return {
    edit: canManage ? () => setOpenDialog("edit") : undefined,
    deactivate: canManage && employee.isActive && employee.id !== currentUser.id ? () => setOpenDialog("deactivate") : undefined,
    reactivate: canManage && !employee.isActive ? () => reactivate.mutate({ isActive: true }) : undefined,
    isReactivating: reactivate.isPending,
    dialogs: (
      <>
        <EmployeeDialog open={openDialog === "edit"} onOpenChange={(open) => !open && close()} employee={employee} />
        {openDialog === "deactivate" && <DeactivateDialog employee={employee} onClose={close} />}
      </>
    ),
  };
}

export function EmployeeMenu({ employee }: { employee: User }) {
  const actions = useEmployeeActions(employee);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${employee.name}`} />}>
          <Ellipsis aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          {actions.edit && <DropdownMenuItem onClick={actions.edit}><Pencil aria-hidden />Edit</DropdownMenuItem>}
          <DropdownMenuItem render={<a href={`mailto:${employee.email}`} />}><Mail aria-hidden />Send email</DropdownMenuItem>
          {actions.deactivate && (
            <DropdownMenuItem variant="destructive" onClick={actions.deactivate}><UserX aria-hidden />Deactivate</DropdownMenuItem>
          )}
          {actions.reactivate && (
            <DropdownMenuItem disabled={actions.isReactivating} onClick={actions.reactivate}><UserCheck aria-hidden />Reactivate</DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {actions.dialogs}
    </>
  );
}

export function EmployeeButtons({ employee }: { employee: User }) {
  const actions = useEmployeeActions(employee);

  return (
    <>
      {actions.edit && <Button variant="outline" onClick={actions.edit}><Pencil aria-hidden />Edit</Button>}
      {actions.deactivate && <Button variant="outline" onClick={actions.deactivate}><UserX aria-hidden />Deactivate</Button>}
      {actions.reactivate && (
        <Button disabled={actions.isReactivating} onClick={actions.reactivate}><UserCheck aria-hidden />Reactivate</Button>
      )}
      {actions.dialogs}
    </>
  );
}
