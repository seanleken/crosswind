import Link from "next/link";
import { redirectIfSignedIn } from "@/server/auth";

export default async function HomePage() {
  await redirectIfSignedIn();
  return (
    <main className="flex flex-col gap-space-8 px-space-6 py-10 md:px-space-12">
      <h1 className="text-display">Crosswind</h1>
      <p className="text-body text-ink-muted">
        Realistic airline pilot rosters for flight simulator pilots.
      </p>
      <div className="flex flex-wrap items-center gap-space-6">
        <Link
          href="/sign-in"
          className="text-body-strong inline-flex min-h-12 items-center rounded-md bg-accent px-space-6 text-on-accent"
        >
          Sign in
        </Link>
        <Link href="/sign-up" className="text-body inline-flex min-h-11 items-center text-ink-muted underline">
          Create an account
        </Link>
      </div>
    </main>
  );
}
