import { expect, request, test as base } from "@playwright/test";
import { emailTo, linkIn } from "./emails";

type State = Awaited<ReturnType<Awaited<ReturnType<typeof request.newContext>>["storageState"]>>;

/** Tests that start signed in. Each worker makes one account, from its own address. */
export const test = base.extend<object, { account: State }>({
  account: [
    async ({}, provide, info) => {
      const baseURL = info.project.use.baseURL ?? "";
      const context = await request.newContext({
        baseURL,
        extraHTTPHeaders: { origin: baseURL, "x-forwarded-for": `10.255.0.${String(info.workerIndex)}` },
      });
      const username = `worker_${String(info.workerIndex)}`;
      const email = `${username}@example.com`;
      const password = "correct horse battery";
      expect((await context.post("/api/auth/sign-up/email", { data: { username, email, password } })).status()).toBe(200);
      await context.get(linkIn(await emailTo(email, "Confirm your email")));
      expect((await context.post("/api/auth/sign-in/username", { data: { username, password } })).status()).toBe(200);
      await provide(await context.storageState());
      await context.dispose();
    },
    { scope: "worker" },
  ],
  storageState: ({ account }, provide) => provide(account),
});
