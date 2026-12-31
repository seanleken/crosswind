"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <main className="flex flex-col gap-space-4 px-space-6 py-10 md:px-space-12">
      <h1 className="text-title">Something went wrong</h1>
      <p className="text-body text-ink-muted">The error has been recorded. Reload to try again.</p>
    </main>
  );
}
