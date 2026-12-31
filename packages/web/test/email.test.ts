import { expect, it } from "vitest";
import { FakeEmailSender } from "../src/email/sender";

it("keeps sent messages so tests can read them", async () => {
  const sender = new FakeEmailSender();
  await sender.send({ to: "a@example.com", subject: "First", text: "1" });
  await sender.send({ to: "a@example.com", subject: "Second", text: "2" });
  await sender.send({ to: "b@example.com", subject: "Other", text: "3" });
  expect(sender.latestTo("a@example.com")?.subject).toBe("Second");
  expect(sender.latestTo("c@example.com")).toBeUndefined();
});
