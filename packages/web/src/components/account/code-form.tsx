"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CODE_ATTEMPTS } from "@/account-rules";
import { authClient } from "@/auth-client";
import { AccountForm, Field, FormLink, SubmitButton } from "./form";
import { FAILED, TOO_MANY, useSubmit } from "./use-submit";

const EXPIRED = "This sign-in has expired. Go back and sign in again.";
const USED_UP = "That code no longer works. Send a new one.";

export function CodeForm() {
  const router = useRouter();
  const [attempts, setAttempts] = useState(CODE_ATTEMPTS);
  const [resent, setResent] = useState(false);

  const { error, pending, run, onSubmit } = useSubmit(async (value) => {
    setResent(false);
    const { error } = await authClient.twoFactor.verifyOtp({
      code: value("code").trim(),
      trustDevice: value("trust") === "on",
    });
    if (!error) {
      router.push("/generate");
      router.refresh();
      return undefined;
    }
    if (error.status === 429) return TOO_MANY;
    if (error.code === "INVALID_CODE") {
      const left = Math.max(0, attempts - 1);
      setAttempts(left);
      return left ? `That code is not right. ${String(left)} ${left === 1 ? "attempt" : "attempts"} left.` : USED_UP;
    }
    if (error.status === 401) return EXPIRED;
    return error.status < 500 ? USED_UP : FAILED;
  });

  const resend = () =>
    run(async () => {
      setResent(false);
      const { error } = await authClient.twoFactor.sendOtp();
      if (error) {
        if (error.status === 429) return TOO_MANY;
        return error.status < 500 ? EXPIRED : FAILED;
      }
      setResent(true);
      setAttempts(CODE_ATTEMPTS);
      return undefined;
    });

  return (
    <AccountForm
      title="Check your email"
      intro="We sent a 6-digit code to the address on your account. It expires in 5 minutes."
      onSubmit={onSubmit}
    >
      <Field
        name="code"
        label="Code"
        code
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        title="6 digits"
        error={error}
        hint={resent ? "We sent a new code." : undefined}
      />
      <label className="text-body flex min-h-11 cursor-pointer items-center gap-space-3">
        <input type="checkbox" name="trust" className="size-5 accent-accent" />
        Trust this device for 30 days
      </label>
      <SubmitButton pending={pending}>Verify</SubmitButton>
      <div className="flex flex-wrap justify-between gap-x-space-4">
        <button
          type="button"
          disabled={pending}
          onClick={() => void resend()}
          className="text-body min-h-11 cursor-pointer text-ink-muted hover:text-ink disabled:cursor-default disabled:opacity-60"
        >
          Send a new code
        </button>
        <FormLink href="/sign-in">Use a different account</FormLink>
      </div>
    </AccountForm>
  );
}
