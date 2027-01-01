// Settings page. The sections shown depend on permissions.

"use client";

import { PageHeader, Panel } from "@/components/shared/page";
import { ChangePasswordForm } from "@/features/auth/change-password-form";
import { useCurrentUser, usePermission } from "@/providers/session-provider";

import { CompanySettings } from "./company-settings";
import { EmailNotifications } from "./email-notifications";
import { TrashPolicy } from "./trash-policy";

export function SettingsView() {
  const canManageCompany = usePermission("organization:manage");
  const { isDemo } = useCurrentUser().organization;
  return (
    <div className="mx-auto max-w-3xl">
      {/* Turns every control inside off. The API refuses these changes in a demo company anyway. */}
      <fieldset disabled={isDemo} className="min-w-0 space-y-5">
        <PageHeader title="Settings" />
        <Panel title="Password" description={isDemo ? "Demo accounts are shared, so their password cannot be changed." : "Changing it signs you out on your other devices."}>
          <ChangePasswordForm />
        </Panel>
        <EmailNotifications />
        {canManageCompany && <CompanySettings />}
        {canManageCompany && <TrashPolicy />}
      </fieldset>
    </div>
  );
}
