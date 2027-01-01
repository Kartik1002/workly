// Open invitations, which can be revoked.

"use client";

import { type Invitation, ROLE_NAMES } from "@workly/shared";
import { Mail, Trash2 } from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Panel } from "@/components/shared/page";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { useInvitations, useRevokeInvitation } from "@/hooks/use-employees";
import { formatTimestampDate } from "@/lib/dates";
import { useCurrentUser } from "@/providers/session-provider";

export function InvitationsTab() {
  const { data: invitations, error, refetch } = useInvitations();
  const revoke = useRevokeInvitation();
  const canDelete = !useCurrentUser().organization.isDemo;
  const [toRevoke, setToRevoke] = useState<Invitation>();

  return (
    <>
      <Panel>
        {!invitations ? (
          error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows rows={4} />
        ) : invitations.length === 0 ? (
          <EmptyState icon={Mail} title="No open invitations" description="People you invite are listed here until they join." />
        ) : (
          <ul className="divide-y">
            {invitations.map((invitation) => (
              <li key={invitation.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{invitation.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {invitation.email} · {ROLE_NAMES[invitation.role.key]} · invited by {invitation.invitedBy}
                  </span>
                </span>
                <span className={invitation.isExpired ? "text-xs text-danger" : "text-xs text-muted-foreground"}>
                  {invitation.isExpired ? "Expired" : `Until ${formatTimestampDate(invitation.expiresAt)}`}
                </span>
                {canDelete && (
                  <Button variant="ghost" size="icon-sm" aria-label={`Revoke the invitation for ${invitation.name}`} onClick={() => setToRevoke(invitation)}>
                    <Trash2 aria-hidden />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {toRevoke && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setToRevoke(undefined)}
          title={`Revoke the invitation for ${toRevoke.name}?`}
          description="The link stops working at once. You can invite them again."
          confirmLabel="Revoke"
          isPending={revoke.isPending}
          onConfirm={() => revoke.mutate(toRevoke.id, { onSettled: () => setToRevoke(undefined) })}
        />
      )}
    </>
  );
}
