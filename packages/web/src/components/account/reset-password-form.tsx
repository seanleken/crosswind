"use client";

import { useRouter } from "next/navigation";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/account-rules";
import { authClient } from "@/auth-client";
import { AccountForm, Field, FormLink, SubmitButton } from "./form";
import { FAILED, TOO_MANY, useSubmit } from "./use-submit";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const { error, pending, onSubmit } = useSubmit(async (value) => {
    const { error } = await authClient.resetPassword({ newPassword: value("password"), token });
    if (error) {
      if (error.status === 429) return TOO_MANY;
      return error.code === "INVALID_TOKEN" ? "That link has expired or was already used. Ask for a new one." : FAILED;
    }
    router.push("/sign-in?reset=1");
    return undefined;
  });

  return (
    <AccountForm title="Choose a new password" intro="This signs you out everywhere." onSubmit={onSubmit}>
      <Field
        name="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        minLength={PASSWORD_MIN}
        maxLength={PASSWORD_MAX}
        hint={`At least ${String(PASSWORD_MIN)} characters.`}
        error={error}
      />
      <SubmitButton pending={pending}>Change password</SubmitButton>
      <FormLink href="/forgot-password">Send another link</FormLink>
    </AccountForm>
  );
}
