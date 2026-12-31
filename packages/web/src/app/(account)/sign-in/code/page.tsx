import type { Metadata } from "next";
import { CodeForm } from "@/components/account/code-form";
import { redirectIfSignedIn } from "@/server/auth";

export const metadata: Metadata = { title: "Enter your code" };

export default async function CodePage() {
  await redirectIfSignedIn();
  return <CodeForm />;
}
