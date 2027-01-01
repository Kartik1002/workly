// Settings page. The sections shown depend on permissions.

"use client";

import { PageHeader } from "@/components/shared/page";
import { usePermission } from "@/providers/session-provider";

import { EmailNotifications } from "./email-notifications";
import { SignInMethods } from "./sign-in-methods";
import { TrashPolicy } from "./trash-policy";

export function SettingsView() {
  const canManageCompany = usePermission("organization:manage");
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Settings" />
      <SignInMethods />
      <EmailNotifications />
      {canManageCompany && <TrashPolicy />}
    </div>
  );
}
