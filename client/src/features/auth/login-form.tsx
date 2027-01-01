// Sign-in with email and password.

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { type LoginInput, loginInputSchema } from "@workly/shared";
import { useForm } from "react-hook-form";

import { FormField } from "@/components/shared/fields";
import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLogin } from "@/hooks/use-session";
import { getSafePath } from "@/lib/safe-path";
import { ApiClientError } from "@/services/api-client";

export function LoginForm() {
  const login = useLogin();
  const { register, handleSubmit, resetField, setFocus, formState } = useForm<LoginInput>({
    resolver: zodResolver(loginInputSchema),
    defaultValues: { email: "", password: "" },
  });
  const { errors } = formState;

  const onSubmit = handleSubmit((values) => {
    login.mutate(values, {
      onSuccess: () => {
        window.location.replace(getSafePath(new URLSearchParams(window.location.search).get("next")));
      },
      onError: () => {
        resetField("password");
        setFocus("password");
      },
    });
  });
  // Stays busy after success, until the next page has loaded.
  const isBusy = login.isPending || login.isSuccess;

  return (
    // method="post" keeps the password out of the address bar if the form is sent before the page is ready.
    <form method="post" onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4">
      {login.error && (
        <Notice tone="error">
          {login.error instanceof ApiClientError
            ? login.error.message
            : "Workly could not be reached. Check your connection and try again."}
        </Notice>
      )}
      <FormField label="Email" error={errors.email?.message}>
        {(field) => <Input {...field} {...register("email")} type="email" autoComplete="username" autoFocus />}
      </FormField>
      <FormField label="Password" error={errors.password?.message}>
        {(field) => <Input {...field} {...register("password")} type="password" autoComplete="current-password" />}
      </FormField>
      <Button type="submit" className="w-full" disabled={isBusy}>{isBusy ? "Signing in…" : "Sign in"}</Button>
    </form>
  );
}
