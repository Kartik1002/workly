// Second step of registering a company: its name, and the administrator's name and password.

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { completeSignUpInputSchema, ERROR_CODES, PASSWORD_MIN_LENGTH } from "@workly/shared";
import { MailX } from "lucide-react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { FormField } from "@/components/shared/fields";
import { Notice } from "@/components/shared/notice";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCompleteSignUp, useSignUpPreview } from "@/hooks/use-session";
import { deviceTimeZone } from "@/lib/time-zones";
import { forgetLinkToken } from "@/lib/link-token";
import { ApiClientError } from "@/services/api-client";

const formSchema = completeSignUpInputSchema.omit({ token: true, timeZone: true });

function CompanyForm({ token, email }: { token: string; email: string }) {
  const complete = useCompleteSignUp();
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { companyName: "", name: "", password: "" },
  });
  const onSubmit = handleSubmit((values) => {
    complete.mutate(
      { token, timeZone: deviceTimeZone(), ...values },
      {
        onSuccess: () => {
          forgetLinkToken("sign-up");
          window.location.replace("/");
        },
      },
    );
  });
  const isBusy = complete.isPending || complete.isSuccess;

  return (
    <form method="post" onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4">
      {complete.error && <Notice tone="error">{complete.error.message}</Notice>}
      <FormField label="Company name" error={errors.companyName?.message}>
        {(field) => <Input {...field} {...register("companyName")} autoComplete="organization" autoFocus />}
      </FormField>
      <FormField label="Your full name" error={errors.name?.message}>
        {(field) => <Input {...field} {...register("name")} autoComplete="name" />}
      </FormField>
      <FormField label="Email" hint="Confirmed by the link you opened">
        {(field) => <Input {...field} type="email" autoComplete="username" value={email} readOnly />}
      </FormField>
      <FormField label="Choose a password" error={errors.password?.message} hint={`At least ${PASSWORD_MIN_LENGTH} characters`}>
        {(field) => <Input {...field} {...register("password")} type="password" autoComplete="new-password" />}
      </FormField>
      <Button type="submit" className="w-full" disabled={isBusy}>{isBusy ? "Creating…" : "Create the company"}</Button>
    </form>
  );
}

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
  return <CompanyForm token={signUp.token} email={signUp.email} />;
}
