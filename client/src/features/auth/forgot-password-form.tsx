// Asks for a link to choose a new password. Never says whether the account exists.

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { type RequestPasswordResetInput, requestPasswordResetInputSchema } from "@workly/shared";
import { MailCheck } from "lucide-react";
import { useForm } from "react-hook-form";

import { FormField } from "@/components/shared/fields";
import { Notice } from "@/components/shared/notice";
import { EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRequestPasswordReset } from "@/hooks/use-session";

export function ForgotPasswordForm() {
  const request = useRequestPasswordReset();
  const { register, handleSubmit, formState } = useForm<RequestPasswordResetInput>({
    resolver: zodResolver(requestPasswordResetInputSchema),
    defaultValues: { email: "" },
  });
  const onSubmit = handleSubmit((values) => request.mutate(values));

  if (request.isSuccess) {
    return (
      <EmptyState
        icon={MailCheck}
        title="Look into your mailbox"
        description={`If ${request.variables.email} belongs to an account, a link is on its way. It works for one hour. Also check your spam folder.`}
      />
    );
  }
  return (
    <form method="post" onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4">
      {request.error && <Notice tone="error">{request.error.message}</Notice>}
      <FormField label="Email" error={formState.errors.email?.message} hint="We send you a link for choosing a new password">
        {(field) => <Input {...field} {...register("email")} type="email" autoComplete="username" autoFocus />}
      </FormField>
      <Button type="submit" className="w-full" disabled={request.isPending}>{request.isPending ? "Sending…" : "Send the link"}</Button>
    </form>
  );
}
