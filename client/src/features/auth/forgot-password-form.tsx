// Asks for a link to choose a new password.

"use client";

import { useRequestPasswordReset } from "@/hooks/use-session";

import { EmailLinkForm } from "./email-link-form";

export function ForgotPasswordForm() {
  return (
    <EmailLinkForm
      request={useRequestPasswordReset()}
      label="Email"
      hint="We send you a link for choosing a new password"
      describeSent={(email) => `If ${email} belongs to an account, a link is on its way. It works for one hour.`}
    />
  );
}
