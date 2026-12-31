import type { EmailMessage } from "./sender";

/*
 * None of these repeat the username. Anyone can sign up with someone else's address, and a username can
 * look like a web address.
 */
type Draft = Omit<EmailMessage, "to">;

export const verifyEmail = (url: string): Draft => ({
  subject: "Confirm your email for Crosswind",
  text: `Hello,

Open this link to confirm your email address. It works for 1 hour.

${url}

If you did not create a Crosswind account, ignore this email.`,
});

export const resetPassword = (url: string): Draft => ({
  subject: "Reset your Crosswind password",
  text: `Hello,

Open this link to choose a new password. It works once, for 1 hour.

${url}

If you did not ask for this, ignore this email. Your password has not changed.`,
});

export const signInCode = (code: string): Draft => ({
  subject: "Your Crosswind sign-in code",
  text: `Your sign-in code is ${code}

It works once, for 5 minutes. Someone entered your password to get this far. If it was not you, reset your password.`,
});

export const alreadyRegistered = (signInUrl: string): Draft => ({
  subject: "You already have a Crosswind account",
  text: `Hello,

Someone tried to sign up with this email address, which already has an account. If it was you, sign in here, or use "Forgot password?" on that page:

${signInUrl}

If it was not you, ignore this email.`,
});
