// Names the new company and its administrator. The email address was either confirmed by a link, or is asked for here.

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { PASSWORD_MIN_LENGTH, registerCompanyInputSchema } from "@workly/shared";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { FormField } from "@/components/shared/fields";
import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateCompany } from "@/hooks/use-session";
import { forgetLinkToken } from "@/lib/link-token";
import { deviceTimeZone } from "@/lib/time-zones";

const formSchema = registerCompanyInputSchema.omit({ timeZone: true });

export function CompanyForm({ confirmed }: { confirmed?: { token: string; email: string } }) {
  const create = useCreateCompany(confirmed?.token);
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { companyName: "", name: "", email: confirmed?.email ?? "", password: "" },
  });
  const onSubmit = handleSubmit((values) => {
    create.mutate(
      { timeZone: deviceTimeZone(), ...values },
      {
        onSuccess: () => {
          forgetLinkToken("sign-up");
          window.location.replace("/");
        },
      },
    );
  });
  const isBusy = create.isPending || create.isSuccess;

  return (
    <form method="post" onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4">
      {create.error && <Notice tone="error">{create.error.message}</Notice>}
      <FormField label="Company name" error={errors.companyName?.message}>
        {(field) => <Input {...field} {...register("companyName")} autoComplete="organization" autoFocus />}
      </FormField>
      <FormField label="Your full name" error={errors.name?.message}>
        {(field) => <Input {...field} {...register("name")} autoComplete="name" />}
      </FormField>
      <FormField label="Email" error={errors.email?.message} hint={confirmed ? "Confirmed by the link you opened" : "You sign in with it, as the company's administrator"}>
        {(field) => <Input {...field} {...register("email")} type="email" autoComplete="username" readOnly={Boolean(confirmed)} />}
      </FormField>
      <FormField label="Choose a password" error={errors.password?.message} hint={`At least ${PASSWORD_MIN_LENGTH} characters`}>
        {(field) => <Input {...field} {...register("password")} type="password" autoComplete="new-password" />}
      </FormField>
      <Button type="submit" className="w-full" disabled={isBusy}>{isBusy ? "Creating…" : "Create the company"}</Button>
    </form>
  );
}
