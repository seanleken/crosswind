import { createHash } from "node:crypto";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { countAttempt, type Database } from "@crosswind/db";
import * as schema from "@crosswind/db/schema";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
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
}

const HOUR = 60 * 60;
const LIMIT_WINDOW = 15 * 60;

/** Attempts allowed for one account in 15 minutes, from any number of addresses. */
const accountLimits = {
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

/**
 * The library limits requests per client address only. This adds the limit per account, so that
 * guesses spread over many addresses are stopped too. The answer is the same whether or not the
 * account exists.
 */
function limitPerAccount(db: Database) {
  type Context = Parameters<Parameters<typeof createAuthMiddleware>[0]>[0];

  /** The user a sign-in names, or the name itself when there is no such user. */
  const accountNamed = async (ctx: Context, field: "username" | "email", value: unknown) => {
    const name = typeof value === "string" ? value.trim().toLowerCase() : "";
    const found = await ctx.context.adapter.findOne<{ id: string }>({
      model: "user",
      where: [{ field, value: name }],
    });
    return found?.id ?? `${field}:${name}`;
  };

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
        return ["signIn", await accountNamed(ctx, "username", body.username)];
      case "/sign-in/email":
        return ["signIn", await accountNamed(ctx, "email", body.email)];
      case "/two-factor/send-otp":
        return ["sendCode", await accountPending(ctx)];
      case "/two-factor/verify-otp":
        return ["enterCode", await accountPending(ctx)];
      case "/sign-up/email":
      case "/request-password-reset":
      case "/send-verification-email":
        return ["email", await accountNamed(ctx, "email", body.email)];
      default:
        return undefined;
    }
  };

  return createAuthMiddleware(async (ctx) => {
    const [kind, account] = (await attempt(ctx)) ?? [];
    if (!kind || !account) return;
    // Hashed, so the table holds no email addresses.
    const key = createHash("sha256").update(`${kind}:${account}`).digest("hex");
    if ((await countAttempt(db, key, LIMIT_WINDOW)) > accountLimits[kind]) {
      throw new APIError("TOO_MANY_REQUESTS", { message: "Too many requests. Please try again later." });
    }
  });
}

export function createAuth({ db, email, secret, baseURL, runInBackground }: AuthOptions) {
  const send = (to: string, draft: Omit<EmailMessage, "to">) => email.send({ to, ...draft });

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
      sendResetPassword: ({ user, token }) =>
        send(user.email, resetPassword(user.name, `${baseURL}/reset-password?token=${token}`)),
      // Sign-up answers the same for a known address, so its owner is told by email instead.
      onExistingUserSignUp: ({ user }) => send(user.email, alreadyRegistered(user.name, `${baseURL}/sign-in`)),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: false,
      expiresIn: HOUR,
      sendVerificationEmail: ({ user, token }) => {
        const query = new URLSearchParams({ token, callbackURL: "/sign-in?verified=1" });
        return send(user.email, verifyEmail(user.name, `${baseURL}/api/auth/verify-email?${query.toString()}`));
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

    hooks: { before: limitPerAccount(db) },
    // In the database, because memory is not shared between the servers that run the app.
    rateLimit: { enabled: true, storage: "database" },
    advanced: {
      // Vercel overwrites this header, so a client cannot choose its own address.
      ipAddress: { ipAddressHeaders: ["x-forwarded-for"] },
      backgroundTasks: { handler: runInBackground },
    },
  });
}
