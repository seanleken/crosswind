import * as Sentry from "@sentry/nextjs";
import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { cache } from "react";
import { createEmailSender } from "@/email/create-sender";
import { createAuth } from "./auth-config";
import { getDb } from "./db";
import { readAuthEnv } from "./env";

let auth: ReturnType<typeof createAuth> | undefined;

/** Made when first needed, so pages that need no account work without the account settings. */
export function getAuth() {
  if (!auth) {
    const env = readAuthEnv();
    auth = createAuth({
      db: getDb(),
      email: createEmailSender(env),
      secret: env.BETTER_AUTH_SECRET,
      baseURL: env.BETTER_AUTH_URL,
      runInBackground: (work) => {
        after(work);
      },
      reportError: (error) => {
        Sentry.captureException(error);
        // The server may be paused as soon as the response is sent.
        after(() => Sentry.flush(2_000));
      },
    });
  }
  return auth;
}

/** Who is signed in, read from the database once per request. */
export const getSession = cache(async () => {
  const requestHeaders = await headers();
  // Visitors without a cookie cost no query.
  if (!getSessionCookie(requestHeaders)) return null;
  // A page cannot send a cookie, so it must not extend the session: `KeepSignedIn` does that.
  return getAuth().api.getSession({ headers: requestHeaders, query: { disableRefresh: true } });
});

/**
 * For everything in the app: visitors go to the sign-in page. Each page calls this itself, because
 * moving between pages does not run the layout again.
 */
export async function requireSession() {
  return (await getSession()) ?? redirect("/sign-in");
}

/** For the sign-in and sign-up pages, which are no use to someone already signed in. */
export async function redirectIfSignedIn() {
  if (await getSession()) redirect("/generate");
}
