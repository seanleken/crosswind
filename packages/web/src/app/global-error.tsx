"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import "./globals.css";

/** Replaces the root layout when that itself fails, so it brings its own html and body. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <main className="flex flex-col gap-space-4 px-space-6 py-10">
          <h1 className="text-title">Something went wrong</h1>
          <p className="text-body text-ink-muted">
            The error has been recorded. Reload to try again.
          </p>
        </main>
      </body>
    </html>
  );
}
