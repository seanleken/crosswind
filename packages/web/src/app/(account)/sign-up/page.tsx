import type { Metadata } from "next";
import { SignUpForm } from "@/components/account/sign-up-form";
import { redirectIfSignedIn } from "@/server/auth";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignUpPage() {
  await redirectIfSignedIn();
  return <SignUpForm />;
}
