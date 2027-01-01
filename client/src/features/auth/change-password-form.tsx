// Form in Settings for choosing a new password.

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { changePasswordInputSchema, PASSWORD_MIN_LENGTH } from "@workly/shared";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { FormField } from "@/components/shared/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useChangePassword } from "@/hooks/use-session";
import { ApiClientError } from "@/services/api-client";

const formSchema = z
  .intersection(changePasswordInputSchema, z.object({ confirmation: z.string() }))
  .refine((values) => values.confirmation === values.newPassword, {
    path: ["confirmation"],
    error: "The passwords do not match",
  });

type FormValues = z.infer<typeof formSchema>;

export function ChangePasswordForm() {
  const changePassword = useChangePassword();
  const { register, handleSubmit, reset, setError, formState } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmation: "" },
  });
  const { errors } = formState;

  const onSubmit = handleSubmit(({ currentPassword, newPassword }) => {
    changePassword.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          reset();
          toast.success("Password changed. Other devices were signed out.");
        },
        onError: (error) => {
          const wrongPassword =
            error instanceof ApiClientError && error.details?.find((detail) => detail.path === "currentPassword");
          if (wrongPassword) setError("currentPassword", { message: wrongPassword.message }, { shouldFocus: true });
          else toast.error(error.message);
        },
      },
    );
  });

  return (
    <form method="post" onSubmit={(event) => void onSubmit(event)} noValidate className="max-w-sm space-y-4 px-4 pb-4">
      <FormField label="Current password" error={errors.currentPassword?.message}>
        {(field) => <Input {...field} {...register("currentPassword")} type="password" autoComplete="current-password" />}
      </FormField>
      <FormField label="New password" error={errors.newPassword?.message} hint={`At least ${PASSWORD_MIN_LENGTH} characters`}>
        {(field) => <Input {...field} {...register("newPassword")} type="password" autoComplete="new-password" />}
      </FormField>
      <FormField label="Repeat new password" error={errors.confirmation?.message}>
        {(field) => <Input {...field} {...register("confirmation")} type="password" autoComplete="new-password" />}
      </FormField>
      <Button type="submit" disabled={changePassword.isPending}>Change password</Button>
    </form>
  );
}
