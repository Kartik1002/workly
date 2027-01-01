// First step of registering a company: the email address.

"use client";

import { Building2 } from "lucide-react";

import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { useAuthOptions, useRequestSignUp } from "@/hooks/use-session";

import { EmailLinkForm } from "./email-link-form";

export function SignUpForm() {
  const { data: options, error, refetch } = useAuthOptions();
  const request = useRequestSignUp();

  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!options) return <LoadingRows rows={2} />;
  if (!options.canSignUp) {
    return <EmptyState icon={Building2} title="Registration is closed" description="New companies cannot register here at the moment." />;
  }
  return (
    <EmailLinkForm
      request={request}
      label="Your work email"
      hint="We send you a link to confirm it. You become the company's administrator."
      describeSent={(email) => `We sent a message to ${email}. Its link works for 24 hours.`}
    />
  );
}
