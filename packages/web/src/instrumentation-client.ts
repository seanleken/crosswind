import * as Sentry from "@sentry/nextjs";
import { privacy } from "./sentry-options";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({ dsn, ...privacy });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
