// Profile pictures, with initials when there is none.

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { toApiUrl } from "@/services/api-client";
import type { UserSummary } from "@/types/user";

const TINTS = [
  "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-100",
  "bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-100",
  "bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100",
  "bg-rose-100 text-rose-800 dark:bg-rose-900 dark:text-rose-100",
  "bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-100",
  "bg-lime-100 text-lime-900 dark:bg-lime-900 dark:text-lime-100",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return `${parts[0]?.[0] ?? ""}${parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : ""}`.toUpperCase();
}

/** The same person always gets the same tint. */
function getTint(id: string): string {
  const sum = [...id].reduce((total, character) => total + character.charCodeAt(0), 0);
  return TINTS[sum % TINTS.length] ?? "";
}

type AvatarSize = "sm" | "default" | "lg";

export function UserAvatar({ user, size = "default", className }: { user: UserSummary; size?: AvatarSize; className?: string }) {
  return (
    <Avatar size={size} title={user.name} className={className}>
      {/* The initials stay until the picture has loaded, and if it cannot be loaded. */}
      {user.avatarUrl && <AvatarImage src={toApiUrl(user.avatarUrl)} alt={user.name} />}
      <AvatarFallback className={cn("font-medium", getTint(user.id), size === "sm" && "text-[0.625rem]")}>
        <span aria-hidden>{getInitials(user.name)}</span>
        <span className="sr-only">{user.name}</span>
      </AvatarFallback>
    </Avatar>
  );
}

export function AvatarStack({ users, max = 3 }: { users: UserSummary[]; max?: number }) {
  if (users.length === 0) {
    return <span className="text-xs text-muted-foreground">Unassigned</span>;
  }

  const hidden = users.slice(max);

  return (
    <div className="flex items-center -space-x-1">
      {users.slice(0, max).map((user) => (
        <UserAvatar key={user.id} user={user} size="sm" className="ring-1 ring-card" />
      ))}
      {hidden.length > 0 && (
        <span
          title={hidden.map((user) => user.name).join(", ")}
          className="z-10 flex size-6 items-center justify-center rounded-full bg-muted text-[0.625rem] font-medium ring-1 ring-card"
        >
          +{hidden.length}
        </span>
      )}
    </div>
  );
}

export function UserLine({ user, detail }: { user: UserSummary; detail?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <UserAvatar user={user} />
      <div className="min-w-0">
        <p className="truncate font-medium">{user.name}</p>
        <p className="truncate text-xs text-muted-foreground">{detail ?? user.jobTitle}</p>
      </div>
    </div>
  );
}
