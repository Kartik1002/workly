// Settings page. The sections shown depend on permissions.

"use client";

import { PageHeader, Panel } from "@/components/shared/page";
import { ChangePasswordForm } from "@/features/auth/change-password-form";
import { usePermission } from "@/providers/session-provider";

import { CompanySettings } from "./company-settings";
import { EmailNotifications } from "./email-notifications";
import { TrashPolicy } from "./trash-policy";

export function SettingsView() {
  const canManageCompany = usePermission("organization:manage");
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Settings" />
      <Panel title="Password" description="Changing it signs you out on your other devices.">
        <ChangePasswordForm />
      </Panel>
      <EmailNotifications />
      {canManageCompany && <CompanySettings />}
      {canManageCompany && <TrashPolicy />}
    </div>
  );
}
