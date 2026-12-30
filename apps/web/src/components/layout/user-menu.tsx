"use client";

import { Eye, Settings, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";

import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentUser, useSwitchDemoUser } from "@/hooks/use-session";
import { ROLE_LABELS } from "@/lib/task-meta";

export function UserMenu() {
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const switchUser = useSwitchDemoUser();

  if (!user) return <Skeleton className="size-8 rounded-full" />;

  const otherView = user.role === "EMPLOYEE" ? "admin" : "employee";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="Account menu" className="rounded-full" />}>
        <UserAvatar user={user} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <span className="block text-sm font-medium text-foreground">{user.name}</span>
            <span className="block truncate font-normal">{user.email}</span>
            <span className="block font-normal">{ROLE_LABELS[user.role]}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push("/profile")}>
          <UserRound aria-hidden />
          Profile
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push("/settings")}>
          <Settings aria-hidden />
          Settings
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {/* Prototype only: stands in for signing in as someone else. */}
        <DropdownMenuItem onClick={() => switchUser.mutate(otherView, { onSuccess: () => router.push("/") })}>
          <Eye aria-hidden />
          Preview as {otherView}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
