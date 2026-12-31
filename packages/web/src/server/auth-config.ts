import { createHash } from "node:crypto";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { clearAttempts, countAttempt, revokeVerifications, type Database } from "@crosswind/db";
import * as schema from "@crosswind/db/schema";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { APIError, createAuthMiddleware, getSessionFromCtx, isAPIError } from "better-auth/api";
import { twoFactor, username } from "better-auth/plugins";
import { CODE_ATTEMPTS, PASSWORD_MAX, PASSWORD_MIN, USERNAME_MAX, USERNAME_MIN } from "../account-rules";
import { alreadyRegistered, resetPassword, signInCode, verifyEmail } from "../email/messages";
import type { EmailMessage, EmailSender } from "../email/sender";

export interface AuthOptions {
  db: Database;
  email: EmailSender;
  secret: string;
  /** Where the app is served, such as https://example.com. Links in emails start with it. */
  baseURL: string;
  /**
   * Lets work finish after the response is sent. Emails go this way, so that a response takes as
   * long for an address with no account as for one with an account.
   */
  runInBackground: (work: Promise<unknown>) => void;
  /** Told of failures the user is not: an email that was not sent, or an unexpected error. */
  reportError: (error: unknown) => void;
}

const HOUR = 60 * 60;
const LIMIT_WINDOW = 15 * 60;

/** Attempts allowed for one account in 15 minutes, from any number of addresses. */
const accountLimits = {
  /** Every use of a password. */
  signIn: 10,
  sendCode: 5,
  enterCode: 10,
  email: 5,
};

const TWO_FACTOR_COOKIE = "two_factor";

/** Endpoints the app does not use. */
const disabledPaths = [
  // Would tell anyone which usernames exist.
  "/is-username-available",
  "/update-user",
  "/change-password",
  "/two-factor/get-totp-uri",
  "/two-factor/verify-totp",
  "/two-factor/generate-backup-codes",
  "/two-factor/verify-backup-code",
];

type Context = Parameters<Parameters<typeof createAuthMiddleware>[0]>[0];

/** Hashed, so the table holds no email addresses. */
const limitKey = (kind: keyof typeof accountLimits, account: string) =>
  createHash("sha256").update(`${kind}:${account}`).digest("hex");

const named = (field: "username" | "email", value: unknown) =>
  `${field}:${typeof value === "string" ? value.trim().toLowerCase() : ""}`;

/** Forgets wrong passwords, once the user has shown they are the owner. */
async function forgetWrongPasswords(db: Database, user: { id: string; email: string; username?: unknown }) {
  const accounts = [user.id, named("email", user.email), named("username", user.username)];
  await clearAttempts(db, accounts.map((account) => limitKey("signIn", account)));
}

/**
 * The library limits requests per client address only. This adds the limit per account, so that
 * guesses spread over many addresses are stopped too. It counts by the name typed, not by the account
 * found, so the answer shows neither which accounts exist nor which email goes with a username.
 */
function limitPerAccount(db: Database) {
  /** Whoever is part way through signing in, or already signed in. */
  const accountPending = async (ctx: Context) => {
    const cookie = ctx.context.createAuthCookie(TWO_FACTOR_COOKIE);
    const token = await ctx.getSignedCookie(cookie.name, ctx.context.secret);
    const pending = token ? await ctx.context.internalAdapter.findVerificationValue(token) : undefined;
    return pending?.value ?? (await getSessionFromCtx(ctx))?.user.id;
  };

  const attempt = async (ctx: Context): Promise<[keyof typeof accountLimits, string | undefined] | undefined> => {
    const body = (ctx.body ?? {}) as Record<string, unknown>;
    switch (ctx.path) {
      case "/sign-in/username":
        return ["signIn", named("username", body.username)];
      case "/sign-in/email":
        return ["signIn", named("email", body.email)];
      case "/two-factor/enable":
      case "/two-factor/disable":
        return ["signIn", (await getSessionFromCtx(ctx))?.user.id];
      case "/two-factor/send-otp":
        return ["sendCode", await accountPending(ctx)];
      case "/two-factor/verify-otp":
        return ["enterCode", await accountPending(ctx)];
      case "/sign-up/email":
      case "/request-password-reset":
      case "/send-verification-email":
        return ["email", named("email", body.email)];
      default:
        return undefined;
    }
  };

  return async (ctx: Context) => {
    const [kind, account] = (await attempt(ctx)) ?? [];
    if (!kind || !account) return;
    if ((await countAttempt(db, limitKey(kind, account), LIMIT_WINDOW)) > accountLimits[kind]) {
      throw new APIError("TOO_MANY_REQUESTS", { message: "Too many requests. Please try again later." });
    }
  };
}

/** Takes only what the form asks for. The library would store any name and picture it is sent. */
function readSignUp(ctx: Context) {
  const { username, email, password } = (ctx.body ?? {}) as Record<string, unknown>;
  if (typeof username !== "string") throw new APIError("BAD_REQUEST", { message: "A username is required" });
  return { name: username, username, email, password };
}

/**
 * The library starts a trusted device's 30 days again at every sign-in, by replacing its record. This
 * gives the new record the old one's end, so that trust runs out when the user was told it would.
 */
function keepTrustEnd(): NonNullable<NonNullable<BetterAuthOptions["databaseHooks"]>["verification"]> {
  const ends = new WeakMap<object, Date>();
  return {
    delete: {
      before: (old, ctx) => {
        // Expired records are only being tidied away.
        if (ctx?.path.startsWith("/sign-in/") && old.expiresAt > new Date()) ends.set(ctx, old.expiresAt);
        return Promise.resolve();
      },
    },
    create: {
      before: (fresh, ctx) => {
        const end = ctx ? ends.get(ctx) : undefined;
        return Promise.resolve(end ? { data: { ...fresh, expiresAt: end } } : undefined);
      },
    },
  };
}

export function createAuth({ db, email, secret, baseURL, runInBackground, reportError }: AuthOptions) {
  const send = async (to: string, draft: Omit<EmailMessage, "to">) => {
    try {
      await email.send({ to, ...draft });
    } catch (error) {
      // The library only logs this, and the user has already been told to look for the email.
      reportError(error);
      throw error;
    }
  };
  const limit = limitPerAccount(db);

  return betterAuth({
    appName: "Crosswind",
    baseURL,
    secret,
    database: drizzleAdapter(db, { provider: "pg", schema, transaction: true }),
    telemetry: { enabled: false },
    disabledPaths,

    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      requireEmailVerification: true,
      autoSignIn: false,
      resetPasswordTokenExpiresIn: HOUR,
      revokeSessionsOnPasswordReset: true,
      onPasswordReset: async ({ user }) => {
        await revokeVerifications(db, user.id);
        await forgetWrongPasswords(db, user);
      },
      sendResetPassword: ({ user, token }) =>
        send(user.email, resetPassword(`${baseURL}/reset-password?token=${token}`)),
      // Sign-up answers the same for a known address, so its owner is told by email instead. Someone
      // determined can still tell, by trying the same new username again: it is only taken if the
      // address was new.
      onExistingUserSignUp: ({ user }) => send(user.email, alreadyRegistered(`${baseURL}/sign-in`)),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: false,
      expiresIn: HOUR,
      sendVerificationEmail: ({ user, token }) => {
        const query = new URLSearchParams({ token, callbackURL: "/sign-in?verified=1" });
        return send(user.email, verifyEmail(`${baseURL}/api/auth/verify-email?${query.toString()}`));
      },
    },
    verification: { storeIdentifier: "hashed" },

    plugins: [
      username({ displayUsername: false, minUsernameLength: USERNAME_MIN, maxUsernameLength: USERNAME_MAX }),
      twoFactor({
        totpOptions: { disable: true },
        otpOptions: {
          digits: 6,
          // Minutes.
          period: 5,
          allowedAttempts: CODE_ATTEMPTS,
          storeOTP: "hashed",
          sendOTP: ({ user, otp }) => send(user.email, signInCode(otp)),
        },
        trustDeviceMaxAge: 30 * 24 * HOUR,
      }),
    ],

    databaseHooks: { verification: keepTrustEnd() },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        const signUp = ctx.path === "/sign-up/email" ? readSignUp(ctx) : undefined;
        await limit(ctx);
        // Changed in place, because the library merges a returned body with the one that was sent.
        if (signUp) {
          for (const key of Object.keys(ctx.body as object)) Reflect.deleteProperty(ctx.body as object, key);
          Object.assign(ctx.body as object, signUp);
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        // The password was right, even if a code is still to come.
        const user = ctx.path.startsWith("/sign-in/") ? ctx.context.newSession?.user : undefined;
        if (user) await forgetWrongPasswords(db, user);
      }),
    },
    onAPIError: {
      onError: (error) => {
        // Refusals, such as a wrong password, are not failures.
        if (isAPIError(error) && error.statusCode < 500) return;
        console.error(error);
        reportError(error);
      },
    },
    // In the database, because memory is not shared between the servers that run the app.
    rateLimit: { enabled: true, storage: "database" },
    advanced: {
      // Vercel overwrites this header, so a client cannot choose its own address.
      ipAddress: { ipAddressHeaders: ["x-forwarded-for"] },
      backgroundTasks: { handler: runInBackground },
    },
  });
}
