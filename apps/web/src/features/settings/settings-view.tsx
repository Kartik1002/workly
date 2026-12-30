"use client";

import { useState } from "react";

import { PageHeader, Panel } from "@/components/shared/page";
import { Switch } from "@/components/ui/switch";
import { ChangePasswordForm } from "@/features/auth/change-password-form";

const NOTIFICATION_SETTINGS = [
  { id: "assigned", label: "Assignments", description: "Someone assigns a task to you", isOnByDefault: true },
  { id: "mentions", label: "Mentions", description: "Someone mentions you in a comment", isOnByDefault: true },
  { id: "deadlines", label: "Deadlines", description: "A task is due soon or overdue", isOnByDefault: true },
  { id: "status", label: "Status changes", description: "A task you follow moves to another column", isOnByDefault: false },
];

export function SettingsView() {
  const [enabled, setEnabled] = useState(
    () => new Set(NOTIFICATION_SETTINGS.filter((setting) => setting.isOnByDefault).map((setting) => setting.id)),
  );

  const setSetting = (id: string, isOn: boolean) => {
    setEnabled((current) => {
      const next = new Set(current);
      if (isOn) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Settings" />
      <Panel title="Notifications" description="Prototype: choices reset when you leave this page.">
        <ul className="divide-y border-t">
          {NOTIFICATION_SETTINGS.map((setting) => (
            <li key={setting.id}>
              <label className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3 text-sm">
                <span>
                  <span className="block font-medium">{setting.label}</span>
                  <span className="block text-xs text-muted-foreground">{setting.description}</span>
                </span>
                <Switch checked={enabled.has(setting.id)} onCheckedChange={(isOn) => setSetting(setting.id, isOn)} />
              </label>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Password" description="Changing it signs you out on your other devices.">
        <ChangePasswordForm />
      </Panel>
    </div>
  );
}
