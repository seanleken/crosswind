"use client";

import { useState } from "react";
import { PASSWORD_MAX, PASSWORD_MIN, USERNAME_MAX, USERNAME_MIN } from "@/account-rules";
import { authClient } from "@/auth-client";
import { AccountForm, Field, FormLink, SubmitButton } from "./form";
import { FAILED, TOO_MANY, useSubmit } from "./use-submit";

const TAKEN = "That username is taken.";

export function SignUpForm() {
  const [sentTo, setSentTo] = useState<string>();
  const { error, pending, onSubmit } = useSubmit(async (value) => {
    const username = value("username").trim();
    const email = value("email").trim();
    const { error } = await authClient.signUp.email({ name: username, username, email, password: value("password") });
    if (!error) {
      setSentTo(email);
      return undefined;
    }
    if (error.status === 429) return TOO_MANY;
    if (error.code === "USERNAME_IS_ALREADY_TAKEN") return TAKEN;
    return error.status < 500 ? "Check the username, email and password, then try again." : FAILED;
  });

  if (sentTo) {
    return (
      <AccountForm
        title="Check your email"
        intro={`We sent a link to ${sentTo}. Open it within 1 hour to confirm your address, then sign in.`}
      >
        <FormLink href="/sign-in">Go to sign in</FormLink>
      </AccountForm>
    );
  }
  return (
    <AccountForm title="Create an account" onSubmit={onSubmit}>
      <Field
        name="username"
        label="Username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        minLength={USERNAME_MIN}
        maxLength={USERNAME_MAX}
        pattern="[A-Za-z0-9_.]+"
        title="Letters, numbers, dots and underscores"
        error={error === TAKEN ? error : undefined}
      />
      <Field name="email" label="Email" type="email" autoComplete="email" />
      <Field
        name="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        minLength={PASSWORD_MIN}
        maxLength={PASSWORD_MAX}
        hint={`At least ${String(PASSWORD_MIN)} characters.`}
        error={error === TAKEN ? undefined : error}
      />
      <SubmitButton pending={pending}>Create account</SubmitButton>
      <FormLink href="/sign-in">I have an account</FormLink>
    </AccountForm>
  );
}
