"use client";

import { useState } from "react";
import { authClient } from "@/auth-client";
import { AccountForm, Field, FormLink, SubmitButton } from "./form";
import { FAILED, TOO_MANY, useSubmit } from "./use-submit";

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const { error, pending, onSubmit } = useSubmit(async (value) => {
    const { error } = await authClient.requestPasswordReset({ email: value("email").trim() });
    if (error) return error.status === 429 ? TOO_MANY : FAILED;
    setSent(true);
    return undefined;
  });

  if (sent) {
    return (
      <AccountForm
        title="Check your email"
        intro="If that address has an account, we sent it a link to choose a new password. It works once, for 1 hour."
      >
        <FormLink href="/sign-in">Back to sign in</FormLink>
      </AccountForm>
    );
  }
  return (
    <AccountForm title="Reset your password" intro="We will email you a link to choose a new one." onSubmit={onSubmit}>
      <Field name="email" label="Email" type="email" autoComplete="email" error={error} />
      <SubmitButton pending={pending}>Send the link</SubmitButton>
      <FormLink href="/sign-in">Back to sign in</FormLink>
    </AccountForm>
  );
}
