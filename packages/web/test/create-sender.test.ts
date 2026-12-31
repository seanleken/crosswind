import { expect, it } from "vitest";
import { createEmailSender } from "../src/email/create-sender";
import { ConsoleEmailSender, ResendEmailSender } from "../src/email/sender";

it("prints emails in development only, and refuses to start elsewhere without a sender", () => {
  expect(createEmailSender({ NODE_ENV: "development" })).toBeInstanceOf(ConsoleEmailSender);
  expect(() => createEmailSender({ NODE_ENV: "production" })).toThrow("RESEND_API_KEY");
  expect(() => createEmailSender({ NODE_ENV: "production", RESEND_API_KEY: "re_made_up" })).toThrow("EMAIL_FROM");
  expect(
    createEmailSender({ NODE_ENV: "production", RESEND_API_KEY: "re_made_up", EMAIL_FROM: "a@example.com" }),
  ).toBeInstanceOf(ResendEmailSender);
});
