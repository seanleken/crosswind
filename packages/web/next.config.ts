import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  // CLAUDE.md already holds the project's instructions, so Next.js should not write an AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
  poweredByHeader: false,
};

const { SENTRY_ORG, SENTRY_PROJECT, SENTRY_AUTH_TOKEN } = process.env;

export default withSentryConfig(nextConfig, {
  silent: !process.env.CI,
  ...(SENTRY_ORG && { org: SENTRY_ORG }),
  ...(SENTRY_PROJECT && { project: SENTRY_PROJECT }),
  // Source maps are uploaded only when a token is present.
  ...(SENTRY_AUTH_TOKEN && { authToken: SENTRY_AUTH_TOKEN }),
});
