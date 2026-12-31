"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/auth-client";
import { AccountForm, Field, FormLink, SubmitButton } from "./form";
import { FAILED, TOO_MANY, useSubmit } from "./use-submit";

export function SignInForm({ notice }: { notice: string | undefined }) {
  const router = useRouter();
  const { error, pending, onSubmit } = useSubmit(async (value) => {
    const name = value("name").trim();
    const password = value("password");
    // A username cannot contain an @.
    const { data, error } = name.includes("@")
      ? await authClient.signIn.email({ email: name, password })
      : await authClient.signIn.username({ username: name, password });
    if (error) {
      if (error.status === 429) return TOO_MANY;
      if (error.code === "EMAIL_NOT_VERIFIED") return "Confirm your email first. We just sent you a new link.";
      // Every other refusal reads the same, so it does not show which accounts exist. A 403 is not about
      // the account: the page came from an address the server does not know.
      return error.status < 500 && error.status !== 403 ? "That username and password don't match." : FAILED;
    }
    if ("twoFactorRedirect" in data) {
      const sent = await authClient.twoFactor.sendOtp();
      if (sent.error) return sent.error.status === 429 ? TOO_MANY : FAILED;
      router.push("/sign-in/code");
      return undefined;
    }
    router.push("/generate");
    router.refresh();
    return undefined;
  });

  return (
    <AccountForm title="Sign in" intro={notice} onSubmit={onSubmit}>
      <Field name="name" label="Username or email" autoComplete="username" autoCapitalize="none" spellCheck={false} />
      <Field name="password" label="Password" type="password" autoComplete="current-password" error={error} />
      <SubmitButton pending={pending}>Sign in</SubmitButton>
      <div className="flex flex-wrap justify-between gap-x-space-4">
        <FormLink href="/forgot-password">Forgot password?</FormLink>
        <FormLink href="/sign-up">Create an account</FormLink>
      </div>
    </AccountForm>
  );
}
