import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

// Errors only: no tracing, and no user details.
if (dsn) {
  Sentry.init({ dsn, dataCollection: { userInfo: false } });
}
