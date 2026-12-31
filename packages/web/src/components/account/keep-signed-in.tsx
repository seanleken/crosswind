"use client";

import { authClient } from "@/auth-client";

/**
 * Asks for the session when the app opens and when the user comes back to it. Once a day the answer
 * renews the cookie, so only someone away for a week has to sign in again.
 */
export function KeepSignedIn() {
  authClient.useSession();
  return null;
}
