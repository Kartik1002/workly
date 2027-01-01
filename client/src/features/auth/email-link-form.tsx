// Asks for an email address and sends a link there. Never says whether an account exists.

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { UseMutationResult } from "@tanstack/react-query";
import { emailSchema } from "@workly/shared";
import { MailCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { FormField } from "@/components/shared/fields";
import { Notice } from "@/components/shared/notice";
import { EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const formSchema = z.object({ email: emailSchema });
type FormValues = z.infer<typeof formSchema>;

interface EmailLinkFormProps {
  request: UseMutationResult<void, Error, FormValues>;
  label: string;
  hint: string;
  /** Shown after sending. */
  describeSent: (email: string) => string;
}

export function EmailLinkForm({ request, label, hint, describeSent }: EmailLinkFormProps) {
  const { register, handleSubmit, formState } = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues: { email: "" } });
  const onSubmit = handleSubmit((values) => request.mutate(values));

  if (request.isSuccess) {
    return <EmptyState icon={MailCheck} title="Look into your mailbox" description={`${describeSent(request.variables.email)} Also check your spam folder.`} />;
  }
  return (
    <form method="post" onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4">
      {request.error && <Notice tone="error">{request.error.message}</Notice>}
      <FormField label={label} error={formState.errors.email?.message} hint={hint}>
        {(field) => <Input {...field} {...register("email")} type="email" autoComplete="username" autoFocus />}
      </FormField>
      <Button type="submit" className="w-full" disabled={request.isPending}>{request.isPending ? "Sending…" : "Send the link"}</Button>
    </form>
  );
}
