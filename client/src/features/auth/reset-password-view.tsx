// Saves the new password of someone who came from the link in the email.

"use client";

import { ERROR_CODES } from "@workly/shared";
import { CircleCheckBig, MailX } from "lucide-react";
import Link from "next/link";

import { EmptyState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { useLinkToken, useResetPassword } from "@/hooks/use-session";
import { forgetLinkToken } from "@/lib/link-token";
import { ApiClientError } from "@/services/api-client";

import { NewPasswordForm } from "./new-password-form";

export function ResetPasswordView() {
  const { data: token, isPending } = useLinkToken("password-reset");
  const reset = useResetPassword();
  const isUsedUp = reset.error instanceof ApiClientError && reset.error.code === ERROR_CODES.NOT_FOUND;

  if (isPending) return <LoadingRows rows={3} />;
  if (reset.isSuccess) {
    return (
      <EmptyState
        icon={CircleCheckBig}
        title="Your password is saved"
        description="Every device was signed out. Sign in with the new password."
        action={<Button nativeButton={false} render={<Link href="/login" />}>Sign in</Button>}
      />
    );
  }
  if (!token || isUsedUp) {
    return (
      <EmptyState
        icon={MailX}
        title="This link does not work"
        description="It may be older than one hour, have been used already, or have been copied incompletely."
        action={<Button variant="outline" nativeButton={false} render={<Link href="/forgot-password" />}>Ask for a new link</Button>}
      />
    );
  }
  return (
    <NewPasswordForm
      submitLabel="Save password"
      busyLabel="Saving…"
      isBusy={reset.isPending}
      error={reset.error}
      onSubmit={(password) => reset.mutate({ token, password }, { onSuccess: () => forgetLinkToken("password-reset") })}
    />
  );
}
