// A password typed twice. Used by the pages that links from emails open.

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { newPasswordSchema, PASSWORD_MIN_LENGTH } from "@workly/shared";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { FormField } from "@/components/shared/fields";
import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const formSchema = z
  .object({ password: newPasswordSchema, confirmation: z.string() })
  .refine((values) => values.confirmation === values.password, { path: ["confirmation"], error: "The passwords do not match" });

interface NewPasswordFormProps {
  submitLabel: string;
  busyLabel: string;
  isBusy: boolean;
  error: Error | null;
  /** Tells password managers which account the new password is for. */
  email?: string;
  onSubmit: (password: string) => void;
}

export function NewPasswordForm({ submitLabel, busyLabel, isBusy, error, email, onSubmit }: NewPasswordFormProps) {
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { password: "", confirmation: "" },
  });
  const submit = handleSubmit(({ password }) => onSubmit(password));

  return (
    <form method="post" onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
      {error && <Notice tone="error">{error.message}</Notice>}
      {email && <input type="email" autoComplete="username" value={email} readOnly hidden />}
      <FormField label="New password" error={errors.password?.message} hint={`At least ${PASSWORD_MIN_LENGTH} characters`}>
        {(field) => <Input {...field} {...register("password")} type="password" autoComplete="new-password" autoFocus />}
      </FormField>
      <FormField label="Repeat the password" error={errors.confirmation?.message}>
        {(field) => <Input {...field} {...register("confirmation")} type="password" autoComplete="new-password" />}
      </FormField>
      <Button type="submit" className="w-full" disabled={isBusy}>{isBusy ? busyLabel : submitLabel}</Button>
    </form>
  );
}
