import type { ErrorEvent, init } from "@sentry/nextjs";

type Options = NonNullable<Parameters<typeof init>[0]>;

/**
 * What an error report may hold. Sentry collects nearly everything unless told not to, which would
 * include passwords, sign-in codes, reset links and session cookies.
 */
const dataCollection: NonNullable<Options["dataCollection"]> = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  databaseQueryData: false,
  stackFrameVariables: false,
  // Enough to repeat a roster that failed.
  urlQueryParams: { allow: ["airline", "family", "base", "seniority", "seed", "trip", "step"] },
};

export const privacy = {
  dataCollection,
  /** Request bodies are not read in the first place. This makes sure. */
  beforeSend: (event: ErrorEvent) => {
    delete event.request?.data;
    return event;
  },
};
