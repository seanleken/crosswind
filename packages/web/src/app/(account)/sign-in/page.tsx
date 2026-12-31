import type { Metadata } from "next";
import { SignInForm } from "@/components/account/sign-in-form";
import { redirectIfSignedIn } from "@/server/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  await redirectIfSignedIn();
  const { verified, error, reset } = await searchParams;
  const notice = error
    ? "That link has expired. Sign in and we will send you a new one."
    : verified
      ? "Your email is confirmed. You can sign in now."
      : reset
        ? "Your password is changed. Sign in with the new one."
        : undefined;
  return <SignInForm notice={notice} />;
}
