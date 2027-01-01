// Second step of registering a company: its name, and the administrator's name and password.

"use client";

import { ERROR_CODES } from "@workly/shared";
import { MailX } from "lucide-react";
import Link from "next/link";

import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { useSignUpPreview } from "@/hooks/use-session";
import { ApiClientError } from "@/services/api-client";

import { CompanyForm } from "./company-form";

export function ConfirmSignUpView() {
  const { data: signUp, error, isPending, refetch } = useSignUpPreview();

  if (isPending) return <LoadingRows rows={4} />;
  const isUnknown = error instanceof ApiClientError && error.code === ERROR_CODES.NOT_FOUND;
  if (error && !isUnknown) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!signUp) {
    return (
      <EmptyState
        icon={MailX}
        title="This link does not work"
        description="It may be older than 24 hours, have been used already, or have been copied incompletely."
        action={<Button variant="outline" nativeButton={false} render={<Link href="/signup" />}>Start again</Button>}
      />
    );
  }
  return <CompanyForm confirmed={signUp} />;
}
