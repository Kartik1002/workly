// Lets everyone choose whether their notifications also arrive by email.

"use client";

import { useId } from "react";

import { Panel } from "@/components/shared/page";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useAuthOptions, useUpdateCurrentUser } from "@/hooks/use-session";
import { useCurrentUser } from "@/providers/session-provider";

export function EmailNotifications() {
  const id = useId();
  const { email, emailNotifications } = useCurrentUser();
  const { data: options } = useAuthOptions();
  const update = useUpdateCurrentUser();

  return (
    <Panel title="Email notifications" description="Assignments, mentions, due dates and other notifications, also by email.">
      <div className="space-y-2 px-4 pb-4 text-sm">
        <div className="flex items-center gap-2">
          <Checkbox
            id={id}
            checked={emailNotifications}
            disabled={update.isPending}
            onCheckedChange={(checked) => update.mutate({ emailNotifications: checked })}
          />
          <Label htmlFor={id} className="font-normal">Send my notifications to {email}</Label>
        </div>
        {options?.canSendEmail === false && (
          <p className="text-xs text-muted-foreground">Email is not set up on this installation yet, so nothing is sent for now.</p>
        )}
      </div>
    </Panel>
  );
}
