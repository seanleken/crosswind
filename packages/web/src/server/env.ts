import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  DEBUG_ERROR_TOKEN: z.string().optional(),
});

/** Read when a request needs it, so a build does not need a database. */
export function readEnv(source: Record<string, string | undefined> = process.env) {
  return envSchema.parse(source);
}

const authEnvSchema = z.object({
  NODE_ENV: z.string().optional(),
  BETTER_AUTH_SECRET: z.string().min(32),
  /** Where the app is served. Links in emails start with it. */
  BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  EMAIL_OUTBOX_FILE: z.string().optional(),
});

/** Apart from the rest, so that pages without accounts work before these are set. */
export function readAuthEnv(source: Record<string, string | undefined> = process.env) {
  return authEnvSchema.parse(source);
}
