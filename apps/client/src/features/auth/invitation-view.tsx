// Shows an invitation and lets the person join with a password, Google or GitHub.

"use client";

import { ERROR_CODES, newPasswordSchema, PASSWORD_MIN_LENGTH, ROLE_NAMES } from "@workly/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailX } from "lucide-react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { FormField } from "@/components/shared/fields";
import { Notice } from "@/components/shared/notice";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAcceptInvitation, useInvitationPreview } from "@/hooks/use-session";
import { forgetInvitationToken } from "@/lib/invitation-token";
import { ApiClientError } from "@/services/api-client";

import { OAuthButtons } from "./oauth-buttons";

const formSchema = z.object({ password: newPasswordSchema });

function PasswordForm({ token, email }: { token: string; email: string }) {
  const accept = useAcceptInvitation();
  const { register, handleSubmit, formState } = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { password: "" },
  });
  const onSubmit = handleSubmit(({ password }) => {
    accept.mutate(
      { token, password },
      {
        onSuccess: () => {
          forgetInvitationToken();
          window.location.replace("/");
        },
      },
    );
  });
  const isBusy = accept.isPending || accept.isSuccess;

  return (
    <form method="post" onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4">
      {accept.error && <Notice tone="error">{accept.error.message}</Notice>}
      {/* Tells password managers which account the new password is for. */}
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <FormField label="Choose a password" error={formState.errors.password?.message} hint={`At least ${PASSWORD_MIN_LENGTH} characters`}>
        {(field) => <Input {...field} {...register("password")} type="password" autoComplete="new-password" />}
      </FormField>
      <Button type="submit" className="w-full" disabled={isBusy}>{isBusy ? "Joining…" : "Join with a password"}</Button>
    </form>
  );
}

export function InvitationView() {
  const { data: invitation, error, isPending, refetch } = useInvitationPreview();

  if (isPending) return <LoadingRows rows={4} />;
  const isUnknown = error instanceof ApiClientError && error.code === ERROR_CODES.NOT_FOUND;
  if (error && !isUnknown) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!invitation) {
    return (
      <EmptyState
        icon={MailX}
        title="This invitation does not work"
        description="It may have expired, been used already, or been copied incompletely. Ask your administrator for a new link."
        action={<Button variant="outline" nativeButton={false} render={<Link href="/login" />}>Go to sign in</Button>}
      />
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm">
        Hello {invitation.name}. <strong className="font-medium">{invitation.organization}</strong> invited{" "}
        <strong className="font-medium">{invitation.email}</strong> to join as {ROLE_NAMES[invitation.role]}.
      </p>
      <PasswordForm token={invitation.token} email={invitation.email} />
      <OAuthButtons invitationToken={invitation.token} />
    </div>
  );
}
