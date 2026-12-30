"use client";

import { PageHeader, Panel } from "@/components/shared/page";
import { UserAvatar } from "@/components/shared/user-avatar";
import { formatDate } from "@/lib/dates";
import { useCurrentUser } from "@/providers/session-provider";

export function ProfileView() {
  const user = useCurrentUser();

  const facts = [
    ["Email", user.email],
    ["Role", user.role.name],
    ["Company", user.organization.name],
    ["Department", user.department ?? "None"],
    ["Location", user.location ?? "Not set"],
    ["Joined", formatDate(user.joinedAt)],
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Profile" />
      <Panel>
        <div className="flex items-center gap-4 p-4">
          <UserAvatar user={user} size="lg" />
          <div>
            <p className="font-semibold">{user.name}</p>
            <p className="text-sm text-muted-foreground">{user.jobTitle}</p>
          </div>
        </div>
        {user.bio && <p className="px-4 pb-4 text-sm">{user.bio}</p>}
        <dl className="grid gap-4 border-t p-4 text-sm sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </div>
  );
}
