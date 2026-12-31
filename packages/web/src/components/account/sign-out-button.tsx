"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/auth-client";
import { useRequest } from "./use-submit";

export function SignOutButton() {
  const router = useRouter();
  const { error, pending, run } = useRequest();
  const signOut = () =>
    run(async () => {
      const { error } = await authClient.signOut();
      if (error) return "failed";
      router.push("/sign-in");
      router.refresh();
      return undefined;
    });
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => void signOut()}
        className="text-body flex min-h-11 cursor-pointer items-center px-space-3 text-ink-muted hover:text-ink disabled:cursor-default disabled:opacity-60"
      >
        Sign out
      </button>
      {error && (
        <p role="alert" className="text-body px-space-3 text-danger">
          You are still signed in. Try again.
        </p>
      )}
    </>
  );
}
