import type { ErrorEvent, init } from "@sentry/nextjs";

type Options = NonNullable<Parameters<typeof init>[0]>;

/** Database errors list the values sent, such as session tokens. Some email errors name an address. */
const scrub = (text: string) =>
  text.replace(/\bparams: [\s\S]*/, "params: [removed]").replace(/[^\s"'<>(),;:]+@[^\s"'<>(),;:]+/g, "[email]");

/**
 * What an error report may hold. Sentry collects nearly everything unless told not to, which would
 * include passwords, sign-in codes, reset links and session cookies.
 */
export const privacy = {
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    databaseQueryData: false,
    stackFrameVariables: false,
    // Enough to repeat a roster that failed.
    urlQueryParams: { allow: ["airline", "family", "base", "seniority", "seed", "trip", "step"] },
  },
  /** What was logged and visited before the error. It can hold database values and reset links. */
  maxBreadcrumbs: 0,
  beforeSend: (event: ErrorEvent) => {
    // Request bodies are not read in the first place. This makes sure.
    delete event.request?.data;
    if (event.message) event.message = scrub(event.message);
    for (const exception of event.exception?.values ?? []) {
      if (exception.value) exception.value = scrub(exception.value);
    }
    return event;
  },
} satisfies Options;
