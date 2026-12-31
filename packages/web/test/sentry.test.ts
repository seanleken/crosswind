import * as Sentry from "@sentry/nextjs";
import { expect, it } from "vitest";
import { privacy } from "../src/sentry-options";

it("leaves passwords, reset links, cookies and addresses out of error reports", async () => {
  const sent: string[] = [];
  Sentry.init({
    dsn: "https://key@example.invalid/1",
    ...privacy,
    transport: () => ({
      send: (envelope: unknown) => {
        sent.push(JSON.stringify(envelope));
        return Promise.resolve({ statusCode: 200 });
      },
      flush: () => Promise.resolve(true),
    }),
  });
  Sentry.withIsolationScope((scope) => {
    scope.setSDKProcessingMetadata({
      normalizedRequest: {
        url: "https://example.com/reset-password?token=hidden-link&seed=7",
        method: "POST",
        query_string: "token=hidden-link&seed=7",
        data: JSON.stringify({ newPassword: "hidden-password" }),
        cookies: { session: "hidden-cookie" },
        headers: { cookie: "session=hidden-cookie", "x-forwarded-for": "192.0.2.77" },
      },
    });
    Sentry.captureException(new Error("Deliberate"));
  });
  await Sentry.flush(2000);
  // Only the request part: stack traces quote this file's own source.
  const [report] = sent.map((s) => (JSON.parse(s) as [unknown, [unknown, { request?: object }][]])[1][0]?.[1].request);
  expect(report).toEqual({
    method: "POST",
    query_string: "token=[Filtered]&seed=7",
    url: "https://example.com/reset-password?token=[Filtered]&seed=7",
  });
});
