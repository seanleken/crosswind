"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/auth-client";

export function SignOutButton() {
  const router = useRouter();
  const signOut = async () => {
    const { error } = await authClient.signOut();
    if (error) return;
    router.push("/sign-in");
    router.refresh();
  };
  return (
    <button
      type="button"
      onClick={() => void signOut()}
      className="text-body flex min-h-11 cursor-pointer items-center px-space-3 text-ink-muted hover:text-ink"
    >
      Sign out
    </button>
  );
}
