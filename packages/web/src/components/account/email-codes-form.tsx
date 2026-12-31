"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/auth-client";
import { Field, SubmitButton } from "./form";
import { FAILED, TOO_MANY, useSubmit } from "./use-submit";

/** Turns the emailed code at sign-in on or off. */
export function EmailCodesForm({ on }: { on: boolean }) {
  const router = useRouter();
  const { error, pending, onSubmit } = useSubmit(async (value) => {
    const password = value("password");
    const { error } = on
      ? await authClient.twoFactor.disable({ password })
      : await authClient.twoFactor.enable({ password, method: "otp" });
    if (error) {
      if (error.status === 429) return TOO_MANY;
      return error.code === "INVALID_PASSWORD" ? "That is not your password." : FAILED;
    }
    router.refresh();
    return undefined;
  });

  return (
    // The key empties the password after a change.
    <form key={String(on)} method="post" onSubmit={onSubmit} className="flex max-w-[420px] flex-col gap-space-6">
      <Field name="password" label="Your password" type="password" autoComplete="current-password" error={error} />
      <SubmitButton pending={pending}>{on ? "Turn off emailed codes" : "Turn on emailed codes"}</SubmitButton>
    </form>
  );
}
