import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  DEBUG_ERROR_TOKEN: z.string().optional(),
});

/** Read when a request needs it, so a build does not need a database. */
export function readEnv(source: Record<string, string | undefined> = process.env) {
  return envSchema.parse(source);
}
