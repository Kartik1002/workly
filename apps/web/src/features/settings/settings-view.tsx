"use client";

import { PageHeader } from "@/components/shared/page";

import { SignInMethods } from "./sign-in-methods";

export function SettingsView() {
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Settings" />
      <SignInMethods />
    </div>
  );
}
