import * as Sentry from "@sentry/nextjs";
import { expect, it } from "vitest";
import { privacy } from "../src/sentry-options";

it("leaves passwords, reset links, cookies, addresses and database values out of error reports", async () => {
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
    Sentry.addBreadcrumb({ category: "navigation", data: { to: "/reset-password?token=hidden-link" } });
    const query = new Error('Failed query: select "id" from "session" where "token" = $1\nparams: hidden-token,me@example.com');
    Sentry.captureException(new Error("Not sent to me@example.com", { cause: query }));
  });
  await Sentry.flush(2000);
  // On a build server Sentry also sends a session, which is not a report. Stack traces are left out
  // here because they quote this file's own source.
  type Event = { request?: object; breadcrumbs?: object[]; exception?: { values: { value: string }[] } };
  const items = sent.flatMap((s) => (JSON.parse(s) as [unknown, [{ type: string }, Event][]])[1]);
  const report = items.find(([header]) => header.type === "event")?.[1];
  expect(report?.breadcrumbs ?? []).toEqual([]);
  expect(report?.exception?.values.map((e) => e.value).sort()).toEqual([
    'Failed query: select "id" from "session" where "token" = $1\nparams: [removed]',
    "Not sent to [email]",
  ]);
  expect(report?.request).toEqual({
    method: "POST",
    query_string: "token=[Filtered]&seed=7",
    url: "https://example.com/reset-password?token=[Filtered]&seed=7",
  });
});
